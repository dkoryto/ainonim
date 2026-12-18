"""Bridge between the extension (JavaScript) and polanon, run inside Pyodide.

Rules only, no spaCy: NER needs native wheels that do not exist for Pyodide.
"""

import json
import re
from bisect import bisect_left

from polanon import CASED_TOKEN_PATTERN, Anonymizer, default_guards
from polanon.guards.base import Guard
from polanon.guards.secrets import SecretsGuard
from polanon.types import Span

#: Credentials whose whole match is the secret, in formats polanon's SecretsGuard does not know.
_MORE_SECRETS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\bASIA[0-9A-Z]{16}\b"),  # AWS temporary (STS) access key id
    re.compile(r"\bwhsec_[A-Za-z0-9+/=]{24,}"),  # Stripe webhook signing secret
    re.compile(r"\bnpm_[A-Za-z0-9]{36}\b"),  # npm access token
    re.compile(r"\bhf_[A-Za-z0-9]{34,}\b"),  # Hugging Face token
    re.compile(r"\bSG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}(?![A-Za-z0-9_-])"),  # SendGrid
    re.compile(r"\bSK[0-9a-f]{32}\b"),  # Twilio API key
    re.compile(r"(?<![\d:])\d{8,10}:AA[A-Za-z0-9_-]{33}(?![A-Za-z0-9_-])"),  # Telegram bot token
    re.compile(  # Discord webhook
        r"https://(?:ptb\.|canary\.)?discord(?:app)?\.com/api/webhooks/\d+/[A-Za-z0-9_-]+"
    ),
    re.compile(r"\bdo[opr]_v1_[a-f0-9]{64}\b"),  # DigitalOcean tokens
    re.compile(r"\bshp(?:at|ca|pa|ss)_[a-fA-F0-9]{32}\b"),  # Shopify tokens
)

#: The key in an Azure connection string (`AccountKey=...;`, `SharedAccessKey=...;`), and the salt
#: or pepper of a settings or .env file (`SESSION_SALT=...`): the value alone is the secret.
_MORE_SECRET_VALUES: tuple[re.Pattern[str], ...] = (
    re.compile(
        r"(?<![A-Za-z0-9])(?:AccountKey|SharedAccessKey)=(?P<value>[A-Za-z0-9+/]{20,}={0,2})"
    ),
    # A value that starts with "$", "<", "{" or "%" is a reference such as ${SESSION_SALT}.
    re.compile(r"(?i)(?<=[_-])(?:salt|pepper)\s*[:=]\s*[\"']?(?P<value>(?![$<{%])[^\s\"']{8,})"),
)


class MoreSecretsGuard(Guard):
    """Secrets in formats polanon 0.4.5 does not recognise. Entity type is always ``SECRET``.

    Like polanon's SecretsGuard, a match masks the whole secret with whatever lies inside it.
    """

    name = "ainonim-secrets"

    def detect(self, text: str, enabled: set[str]) -> list[Span]:
        """Return spans covering the credentials found in `text`."""
        if "SECRET" not in enabled:
            return []
        spans = [
            Span(match.start(), match.end(), "SECRET", 1.0, self.name)
            for pattern in _MORE_SECRETS
            for match in pattern.finditer(text)
        ]
        spans += [
            Span(*match.span("value"), "SECRET", 0.9, self.name)
            for pattern in _MORE_SECRET_VALUES
            for match in pattern.finditer(text)
        ]
        return spans


#: What stands in a secret's place in code, a template or an example, starting where polanon's
#: value starts: `${DB_PASSWORD}`, `$DB_PASSWORD`, `%DB_PASSWORD%`, `{{ db_password }}`,
#: `{db_password}`, `<twój token>`, `os.environ['API_KEY']`, `process.env.TOKEN`. Only names fit
#: inside: a shell variable is all capitals, a placeholder holds letters and spaces, `{name}` has
#: no digits, a variable's default (`${DB_PASS:-...}`) is not a name, and an environment lookup
#: ends at its key. So `$ecret2026`, `<Zima2026!>`, `{Zima2026}` and `process.env.X||Zima2026!`
#: are still masked.
_KEY = r"""(?:["'][A-Za-z_]\w*["'])"""
_REFERENCE = re.compile(
    r"\$\{[A-Za-z_]\w*\}"
    r"|\$[A-Z_][A-Z0-9_]*(?![A-Za-z0-9_])"
    r"|%[A-Za-z_]\w*%"
    r"|\{\{\s*[A-Za-z_][\w.]*\s*\}\}"
    r"|\{[A-Za-z_]+\}"
    r"|<[^\W\d](?:[^\W\d]|[ -]){0,39}>"
    r"|(?:os\.environ|process\.env|import\.meta\.env)"
    rf"(?:\.get\({_KEY}\)|\[{_KEY}\]|\.[A-Za-z_]\w*(?![\w.(]))"
    rf"|(?:os\.getenv|getenv|System\.getenv|ENV\.fetch)\({_KEY}\)"
    rf"|ENV\[{_KEY}\]"
)

#: Values that mean "no secret here": `password: null`, `secret = None`.
_EMPTY_VALUES = frozenset({"null", "none", "nil", "undefined", "true", "false"})


def _is_reference(text: str, span: Span) -> bool:
    """Return whether `span` holds a reference to a secret or an empty value, not the secret.

    polanon's value ends at a space or a quote, so `<twój token>` gives the span `<twój` and
    `os.environ['API_KEY']` gives `os.environ[`: the reference is matched from the span's start
    and must reach at least its end.
    """
    if text[span.start : span.end].lower() in _EMPTY_VALUES:
        return True
    match = _REFERENCE.match(text, span.start)
    return match is not None and match.end() >= span.end


class CodeAwareSecretsGuard(SecretsGuard):
    """polanon's SecretsGuard without the references to a secret that code and templates hold.

    `password: ${DB_PASSWORD}` names where the password comes from; masking it hides nothing and
    makes the code the assistant sees harder to read.
    """

    def detect(self, text: str, enabled: set[str]) -> list[Span]:
        """Return polanon's spans, less those that are references."""
        return [span for span in super().detect(text, enabled) if not _is_reference(text, span)]


_guards = [
    *(
        CodeAwareSecretsGuard() if type(guard) is SecretsGuard else guard
        for guard in default_guards(with_ner=False)
    ),
    MoreSecretsGuard(),
]
_anonymizer = Anonymizer(_guards)

# polanon's own token format, with the optional grammatical case: `<OSOBA_1:dopełniacz>`.
_TOKEN = re.compile(CASED_TOKEN_PATTERN)


def _load_mapping(mapping_json: str) -> dict[str, str]:
    mapping = json.loads(mapping_json)
    if not isinstance(mapping, dict) or not all(
        isinstance(key, str) and isinstance(value, str) for key, value in mapping.items()
    ):
        raise ValueError("mapping_json must be a JSON object of token -> original string")
    return mapping


def _load_disabled(disabled_json: str) -> frozenset[str]:
    disabled = json.loads(disabled_json)
    if not isinstance(disabled, list) or not all(isinstance(item, str) for item in disabled):
        raise ValueError("disabled_json must be a JSON array of entity types")
    return frozenset(disabled)


def _anonymizer_without(disabled: frozenset[str]) -> Anonymizer:
    """The anonymizer with the user's switched-off types left out of detection itself.

    Leaving them out only after the analysis is not enough: where two detections overlap, polanon
    keeps one, so a password inside `postgres://app:password@db` comes out as an EMAIL span, and
    dropping EMAIL afterwards would leave the password in clear. Types polanon does not know (the
    extension's own) are ignored. Making an Anonymizer only sets a few fields, so one per call is
    cheap.
    """
    if not disabled & _anonymizer.enabled:
        return _anonymizer
    return Anonymizer(_guards, enabled=_anonymizer.enabled - disabled)


def _to_utf16(text: str):
    """Return a function that turns a code-point index into `text` into a UTF-16 index.

    A character outside the BMP is one code point in Python and two code units in JavaScript.
    """
    astral = [index for index, char in enumerate(text) if ord(char) > 0xFFFF]
    return lambda index: index + bisect_left(astral, index)


def _tokens(anonymized: str, spans) -> list[str]:
    """Return the token that replaced each span (sorted by start) in `anonymized`.

    Walks the spans in order, tracking how far each earlier replacement moved the text.
    """
    tokens = []
    shift = 0
    for span in spans:
        match = _TOKEN.match(anonymized, span.start + shift)
        if match is None:
            raise ValueError("a span has no token at its place in the anonymized text")
        tokens.append(match.group(0))
        shift += len(match.group(0)) - (span.end - span.start)
    return tokens


def analyze(text: str, mapping_json: str, disabled_json: str = "[]") -> str:
    """Mask `text`, keeping the tokens `mapping_json` already gave out, and return JSON.

    `disabled_json` lists the entity types the user switched off; they are not detected at all.

    Span offsets are UTF-16 code units, the indices of the same string in JavaScript. Each span
    carries the token that stands in its place in `anonymized`.
    """
    anonymizer = _anonymizer_without(_load_disabled(disabled_json))
    result = anonymizer.anonymize_sync(text, _load_mapping(mapping_json))
    spans = sorted(result.spans, key=lambda span: span.start)
    tokens = _tokens(result.anonymized, spans)
    utf16 = _to_utf16(text)
    return json.dumps(
        {
            "anonymized": result.anonymized,
            "spans": [
                {
                    "start": utf16(span.start),
                    "end": utf16(span.end),
                    "entity_type": span.entity_type,
                    "score": span.score,
                    "token": token,
                }
                for span, token in zip(spans, tokens, strict=True)
            ],
            "mapping": result.mapping,
        },
        ensure_ascii=False,
    )


def restore(text: str, mapping_json: str) -> str:
    """Put the originals back in place of the tokens, declining `<OSOBA_1:wołacz>` and the like."""
    return Anonymizer.restore(text, _load_mapping(mapping_json))
