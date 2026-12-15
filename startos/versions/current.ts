import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '0.8.22:0',
  releaseNotes: {
    en_US: `Updates OpenSERP to 0.8.22. Requires StartOS 0.4.3 or later.

**Features**

- PDF pages return their text on extraction.
- The browser recovers on its own after a crash.
- Google and Bing results are steadier and less duplicated.
- Documentation pages can keep their original layout.
- The MCP adapter adds batch extraction and truncates long page text by default.

Full notes: https://github.com/karust/openserp/releases and https://www.npmjs.com/package/@openserp/mcp`,
    es_ES: `Actualiza OpenSERP a 0.8.22. Requiere StartOS 0.4.3 o posterior.

**Novedades**

- Las páginas PDF devuelven su texto al extraerlas.
- El navegador se recupera solo tras un fallo.
- Los resultados de Google y Bing son más estables y menos duplicados.
- Las páginas de documentación pueden conservar su disposición original.
- El adaptador MCP añade extracción por lotes y recorta el texto de las páginas largas de forma predeterminada.

Notas completas: https://github.com/karust/openserp/releases y https://www.npmjs.com/package/@openserp/mcp`,
    de_DE: `Aktualisiert OpenSERP auf 0.8.22. Erfordert StartOS 0.4.3 oder neuer.

**Neuerungen**

- PDF-Seiten liefern bei der Extraktion ihren Text.
- Der Browser erholt sich nach einem Absturz von selbst.
- Google- und Bing-Ergebnisse sind stabiler und weniger doppelt.
- Dokumentationsseiten können ihr ursprüngliches Layout behalten.
- Der MCP-Adapter unterstützt Stapelextraktion und kürzt lange Seitentexte standardmäßig.

Vollständige Hinweise: https://github.com/karust/openserp/releases und https://www.npmjs.com/package/@openserp/mcp`,
    pl_PL: `Aktualizuje OpenSERP do wersji 0.8.22. Wymaga StartOS 0.4.3 lub nowszego.

**Nowości**

- Strony PDF zwracają swój tekst podczas ekstrakcji.
- Przeglądarka sama wraca do sprawności po awarii.
- Wyniki Google i Bing są stabilniejsze i mniej zduplikowane.
- Strony dokumentacji mogą zachować pierwotny układ.
- Adapter MCP obsługuje ekstrakcję wsadową i domyślnie skraca długie teksty stron.

Pełne informacje: https://github.com/karust/openserp/releases oraz https://www.npmjs.com/package/@openserp/mcp`,
    fr_FR: `Met à jour OpenSERP vers 0.8.22. Nécessite StartOS 0.4.3 ou une version ultérieure.

**Nouveautés**

- Les pages PDF renvoient leur texte à l'extraction.
- Le navigateur se rétablit seul après un plantage.
- Les résultats Google et Bing sont plus stables et moins dupliqués.
- Les pages de documentation peuvent conserver leur mise en page d'origine.
- L’adaptateur MCP ajoute l’extraction par lots et tronque par défaut le texte des pages longues.

Notes complètes : https://github.com/karust/openserp/releases et https://www.npmjs.com/package/@openserp/mcp`,
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
