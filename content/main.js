(function () {
    "use strict";

    const { features, settings } = globalThis.aiChatCustomizer;
    const active = new Set();

    features.redBold = {
        host: "gemini.google.com",
        start: () => document.documentElement.classList.add("ai-chat-red-bold"),
        stop: () => document.documentElement.classList.remove("ai-chat-red-bold")
    };

    function apply(values) {
        for (const [key, feature] of Object.entries(features)) {
            if (feature.host && feature.host !== location.hostname) continue;

            if (values[key] && !active.has(key)) {
                active.add(key);
                feature.start();
            } else if (!values[key] && active.has(key)) {
                active.delete(key);
                feature.stop();
            }
        }
    }

    settings.onChange(apply);
    settings.load().then(apply, (error) => {
        console.warn("[AI Chat Customizer] 設定を読み込めないため初期値を使用", error);
        apply(settings.DEFAULTS);
    });
})();
