"use strict";

const DefaultSettings = {
    autoRegister: true,
    checkCollection: true
};

module.exports = function MigrateSettings(from_ver, to_ver, settings) {
    if (from_ver === undefined) return { ...DefaultSettings, ...settings };
    if (from_ver === null) return { ...DefaultSettings };
    return { ...DefaultSettings, ...(settings || {}) };
};
