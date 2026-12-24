(async function () {
    "use strict";

    const { settings } = globalThis.aiChatCustomizer;
    const values = await settings.load();

    for (const input of document.querySelectorAll("input")) {
        input.checked = values[input.name];
        input.addEventListener("change", () => {
            settings.save({ [input.name]: input.checked });
        });
    }
})();
