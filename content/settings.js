(function () {
    "use strict";

    const DEFAULTS = {
        toc: true,
        tabTitle: true,
        redBold: true
    };

    function load() {
        return chrome.storage.sync.get(DEFAULTS);
    }

    function save(changes) {
        return chrome.storage.sync.set(changes);
    }

    function onChange(callback) {
        chrome.storage.onChanged.addListener((changes, areaName) => {
            if (areaName === "sync") {
                load().then(callback);
            }
        });
    }

    globalThis.aiChatCustomizer = {
        features: {},
        settings: { DEFAULTS, load, save, onChange }
    };
})();
