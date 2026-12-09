// updates.js — in-app updates on Android (Settings › Updates), ported from
// slate-app (src/update/*). The app asks GitHub for the latest release of this
// repository, compares its version with the installed one, and offers the APK.
// The download, its SHA-256 check and the hand-off to Android's installer are
// in ApkInstallerPlugin.java; Android asks the user to confirm, and keeps the
// install only if the signing key matches.
//
// window.PaletteAppUpdateRules holds the pure rules (no Capacitor), so
// scripts/test-update.mjs can check them. window.PaletteAppUpdates is the
// controller native/ui.js uses: status, check(), install(), onChange(fn).
(function () {
    'use strict';

    var UPDATE_REPO = 'egenesi0/palette-mobile';
    var LATEST_RELEASE_URL = 'https://api.github.com/repos/' + UPDATE_REPO + '/releases/latest';
    var APK_NAME = /^palette-[\w.-]*\.apk$/;

    /** "v1.2.0", "1.2" and "1.2.0" compare as the same; suffixes are ignored. */
    function parseVersion(text) {
        var m = /^v?(\d+)\.(\d+)(?:\.(\d+))?/.exec(String(text).trim());
        if (!m) return null;
        return [Number(m[1]), Number(m[2]), Number(m[3] || 0)];
    }

    /** True when `candidate` is a higher version than `installed`. Unknown strings are never newer. */
    function isNewer(candidate, installed) {
        var a = parseVersion(candidate);
        var b = parseVersion(installed);
        if (!a || !b) return false;
        for (var i = 0; i < 3; i++) {
            if (a[i] !== b[i]) return a[i] > b[i];
        }
        return false;
    }

    /**
     * The update a release offers: its APK, with the SHA-256 GitHub published
     * for it. A release without a checksum is not offered, because the app
     * would have nothing to check the download against.
     */
    function updateFromRelease(release) {
        if (!release || release.draft || release.prerelease) return null;
        var apk = (release.assets || []).filter(function (a) { return APK_NAME.test(a.name); })[0];
        if (!apk || !/^https:\/\//.test(apk.browser_download_url || '')) return null;
        var digest = /^sha256:([0-9a-f]{64})$/i.exec(apk.digest || '');
        if (!digest) return null;
        return {
            version: String(release.tag_name).replace(/^v/, ''),
            notes: release.body || '',
            pageUrl: release.html_url,
            apkUrl: apk.browser_download_url,
            apkName: apk.name,
            sha256: digest[1].toLowerCase(),
            size: apk.size || null,
        };
    }

    /** The update to show for the installed version, or null when there is none. */
    function availableUpdate(release, installed) {
        var update = updateFromRelease(release);
        if (!update || !isNewer(update.version, installed)) return null;
        return update;
    }

    /** Gives up after 15 seconds, so a dead connection shows an error instead of "checking" forever. */
    var CHECK_TIMEOUT_MS = 15000;
    function fetchLatestRelease(fetchFn) {
        var controller = new AbortController();
        var timer = setTimeout(function () { controller.abort(); }, CHECK_TIMEOUT_MS);
        return (fetchFn || fetch)(LATEST_RELEASE_URL, {
            headers: { Accept: 'application/vnd.github+json' },
            signal: controller.signal,
        })
            .then(function (res) {
                if (!res.ok) throw new Error('GitHub answered ' + res.status);
                return res.json();
            })
            .catch(function (err) {
                if (controller.signal.aborted) throw new Error('GitHub did not answer in time');
                throw err;
            })
            .finally(function () { clearTimeout(timer); });
    }

    window.PaletteAppUpdateRules = {
        parseVersion: parseVersion,
        isNewer: isNewer,
        updateFromRelease: updateFromRelease,
        availableUpdate: availableUpdate,
        fetchLatestRelease: fetchLatestRelease,
    };

    // -----------------------------------------------------------------
    // Controller (Android app only)
    // -----------------------------------------------------------------
    if (typeof document === 'undefined' || document.documentElement.dataset.platform !== 'android') return;
    var P = (window.Capacitor && window.Capacitor.Plugins) || {};
    var store = window.PaletteStorage;
    var LAST_CHECK_KEY = 'native:updateCheck';
    var SIX_HOURS = 6 * 60 * 60 * 1000;

    // { kind: 'idle' | 'checking' | 'upToDate' | 'available' | 'installing'
    //   | 'needsPermission' | 'error', version?, update?, received?, total?, message? }
    var status = { kind: 'idle' };
    var listeners = [];
    function setStatus(s) {
        status = s;
        listeners.forEach(function (fn) { fn(status); });
    }
    function message(err, fallback) {
        return (err && (err.message || err.errorMessage)) || fallback;
    }

    var installed = null;
    function appVersion() {
        if (installed) return Promise.resolve(installed);
        if (!P.App || !P.App.getInfo) return Promise.resolve('?');
        return P.App.getInfo()
            .then(function (info) { return (installed = info.version); })
            .catch(function () { return '?'; });
    }

    var checking = null;
    function check() {
        if (checking) return checking;
        if (status.kind === 'installing') return Promise.resolve();
        setStatus({ kind: 'checking' });
        checking = appVersion()
            .then(function (version) {
                return fetchLatestRelease().then(function (release) {
                    store.setItem(LAST_CHECK_KEY, String(Date.now()));
                    var update = availableUpdate(release, version);
                    setStatus(update ? { kind: 'available', update: update } : { kind: 'upToDate', version: version });
                });
            })
            .catch(function (err) {
                setStatus({ kind: 'error', message: message(err, 'could not check for updates') });
            })
            .finally(function () { checking = null; });
        return checking;
    }

    /** On open and when the app comes back, unless it checked recently. */
    function maybeCheck() {
        var last = Number(store.getItem(LAST_CHECK_KEY)) || 0;
        if (Date.now() - last > SIX_HOURS) check();
    }

    function install() {
        if (status.kind !== 'available' && status.kind !== 'needsPermission') return Promise.resolve();
        var update = status.update;
        var Installer = P.ApkInstaller;
        if (!Installer) {
            setStatus({ kind: 'error', message: 'the installer is missing from this build' });
            return Promise.resolve();
        }
        var handle = null;
        return Installer.canInstall()
            .then(function (r) {
                if (!r.allowed) {
                    setStatus({ kind: 'needsPermission', update: update });
                    return Installer.openInstallSettings();
                }
                setStatus({ kind: 'installing', update: update, received: 0, total: update.size || 0 });
                return Promise.resolve(Installer.addListener('progress', function (p) {
                    if (status.kind !== 'installing') return;
                    setStatus({ kind: 'installing', update: update, received: p.received, total: p.total || status.total });
                }))
                    .then(function (h) {
                        handle = h;
                        return Installer.install({ url: update.apkUrl, sha256: update.sha256, fileName: update.apkName });
                    })
                    .then(function () { setStatus({ kind: 'available', update: update }); });
            })
            .catch(function (err) {
                setStatus({ kind: 'error', message: message(err, 'the update failed') });
            })
            .finally(function () {
                if (handle && handle.remove) handle.remove();
            });
    }

    if (store && store.ready) store.ready.then(maybeCheck);
    try {
        P.App.addListener('resume', maybeCheck);
    } catch (e) {}

    window.PaletteAppUpdates = {
        status: function () { return status; },
        check: check,
        install: install,
        onChange: function (fn) { listeners.push(fn); },
    };
})();
