// What the content script shows on a page: the field icon, the panel next to the field, the
// hover labels and legends of restored values, and the generalised texts the panel writes.
import { area } from './area';

export default area(
  {
    icon: {
      analysing: 'AInonim: trwa analiza pola',
      found: (count: number) => `AInonim: znalezione dane osobowe (${String(count)})`,
      clear: 'AInonim: nie znaleziono danych osobowych',
      failed: 'AInonim: analiza nie powiodła się',
      masked: (count: number) => `AInonim: zamaskowano automatycznie (${String(count)})`,
    },
    panel: {
      label: 'AInonim: znalezione dane osobowe',
      analysing: 'Trwa analiza…',
      clear: 'Nie znaleziono danych osobowych.',
      failed: 'Analiza nie powiodła się.',
      autoMasked: (count: number) =>
        `Zamaskowano automatycznie (${String(count)}). „Cofnij” przywraca tekst.`,
      sendBlocked: (seconds: number) =>
        'Nie wysłano: nie udało się zamaskować danych (analiza nie powiodła się albo trwała ' +
        'za długo). ' +
        `Wyślij ponownie w ciągu ${String(seconds)} s, aby wysłać tekst bez maskowania.`,
      pasteBlocked: (seconds: number) =>
        'Nie wklejono: nie udało się zamaskować danych (analiza nie powiodła się albo trwała ' +
        'za długo). ' +
        `Wklej ponownie w ciągu ${String(seconds)} s, aby wkleić tekst bez maskowania.`,
      pasteRefused:
        'Nie wklejono: pole nie przyjęło zamaskowanego tekstu. Wklej go w innym miejscu albo ' +
        'wyłącz „Maskuj przy wklejaniu”.',
      attachmentWarning:
        'Załączniki (pliki, zrzuty ekranu) nie są sprawdzane ani maskowane przez AInonim.',
      maskHint: 'Zamaskuj zaznaczone dane osobowe w tym polu',
      mask: (count: number) => `Zamaskuj zaznaczone (${String(count)})`,
      revert: 'Cofnij',
      revertHint: 'Cofnij ostatnie maskowanie w tym polu',
      revertReady: 'Przywróć tekst',
      revertStale: 'Tekst w polu zmienił się od maskowania',
      closeHint: 'Zamknij panel AInonim',
      replaceWith: (original: string) => `Zamień „${original}” na`,
      modeToken: 'znacznik',
      modeGeneral: 'ogólnie',
    },
    restore: {
      sentAs: 'wysłano jako',
      modelWrote: 'model napisał',
      legend: 'AInonim – oryginały danych w bloku poniżej:',
      copy: 'AInonim: kopiuj z oryginałami',
      copied: 'AInonim: skopiowano z oryginałami',
      copyFailed: 'AInonim: nie udało się skopiować',
    },
    generalised: {
      date: '[data]',
      year: (year: string) => `${year} r.`,
      address: '[adres]',
      other: '[dane]',
    },
  },
  {
    icon: {
      analysing: 'AInonim: analysing the field',
      found: (count: number) => `AInonim: personal data found (${String(count)})`,
      clear: 'AInonim: no personal data found',
      failed: 'AInonim: analysis failed',
      masked: (count: number) => `AInonim: masked automatically (${String(count)})`,
    },
    panel: {
      label: 'AInonim: personal data found',
      analysing: 'Analysing…',
      clear: 'No personal data found.',
      failed: 'Analysis failed.',
      autoMasked: (count: number) =>
        `Masked automatically (${String(count)}). “Undo” brings the text back.`,
      sendBlocked: (seconds: number) =>
        'Not sent: the data could not be masked (the analysis failed or took too long). ' +
        `Send again within ${String(seconds)} s to send the text unmasked.`,
      pasteBlocked: (seconds: number) =>
        'Not pasted: the data could not be masked (the analysis failed or took too long). ' +
        `Paste again within ${String(seconds)} s to paste the text unmasked.`,
      pasteRefused:
        'Not pasted: the field did not accept the masked text. Paste it elsewhere or turn off ' +
        '“Mask on paste”.',
      attachmentWarning: 'Attachments (files, screenshots) are not scanned or masked by AInonim.',
      maskHint: 'Mask the selected personal data in this field',
      mask: (count: number) => `Mask selected (${String(count)})`,
      revert: 'Undo',
      revertHint: 'Undo the last masking in this field',
      revertReady: 'Bring the text back',
      revertStale: 'The text in the field has changed since the masking',
      closeHint: 'Close the AInonim panel',
      replaceWith: (original: string) => `Replace “${original}” with`,
      modeToken: 'token',
      modeGeneral: 'general',
    },
    restore: {
      sentAs: 'sent as',
      modelWrote: 'the model wrote',
      legend: 'AInonim – original data in the block below:',
      copy: 'AInonim: copy with originals',
      copied: 'AInonim: copied with originals',
      copyFailed: 'AInonim: could not copy',
    },
    generalised: {
      date: '[date]',
      year: (year: string) => year,
      address: '[address]',
      other: '[data]',
    },
  },
);
