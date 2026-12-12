// config.js – lokale Vorgaben für das Weltenbuch
//
// Diese Datei wird beim Start geladen und UNTER die in den Optionen
// gespeicherten Werte gelegt. Sie gilt damit in jedem Browser, auf jedem
// Port und auch nach dem Leeren des Browserspeichers – solange in den
// Optionen nichts anderes gespeichert wurde.
//
// Nur Gruppen eintragen, die abweichen sollen: text, image, ui.
// Mögliche Felder stehen in script.js unter Settings.DEFAULTS.

window.KIRPG_CONFIG = {
  text: {
    // Direkt beim Anbieter – der Browser darf das (CORS ist offen).
    // Ohne Server/Proxy startbar; nur der Key muss in den Optionen stehen.
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    apiKey: '',
  },
};
