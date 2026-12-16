const { configure } = require('./protocol');
const createFusion = require('./fusion');

const COLLECTION_LIMIT = 20;
const TIMEOUT = 4000;
const REGISTER_DELAY = 100;
const RARITY_NAMES = ['common', 'uncommon', 'rare'];
const INCOMING = { filter: { incoming: true } };
const OUTGOING = { order: 100, filter: { incoming: false } };

module.exports.NetworkMod = function CardFusion(mod) {
    const { command, game, dispatch } = mod;
    const unavailable = configure(dispatch);
    game.initialize('inventory');
    const { inventory } = game;
    let collection = null;
    let checkCollection = true;
    let registration = null;
    let timer = null;

    function message(text) {
        command.message(text);
    }

    function schedule(callback, delay) {
        if (timer !== null) mod.clearTimeout(timer);
        timer = mod.setTimeout(() => {
            timer = null;
            callback();
        }, delay);
    }

    function stopRegistration(text) {
        if (timer !== null) mod.clearTimeout(timer);
        timer = null;
        registration = null;
        if (text) message(text);
    }

    function freeSlots() {
        if (!inventory.pockets?.[0]) return null;
        return inventory.pockets.reduce((total, pocket) =>
            total + Math.max(0, pocket.size - Object.keys(pocket.slots).length), 0);
    }

    function isCard(item) {
        return item?.data?.combatItemType === 'COLLECTION_CARD' && item.amount > 0;
    }

    function registerNext() {
        const { stacks } = registration;
        while (stacks.length) {
            const item = inventory.dbids[stacks.shift()];
            if (!isCard(item) || item.container !== 0) continue;
            const owned = collection.get(item.id) ?? 0;
            const amount = Math.min(COLLECTION_LIMIT - owned, item.amount);
            if (amount <= 0) continue;

            registration.pending = { id: item.id, count: owned + amount };
            schedule(() => stopRegistration('The server did not confirm registration. Check your collection before trying again.'), TIMEOUT);
            try {
                if (mod.toServer('C_USE_ITEM', 3, {
                    gameId: game.me.gameId, id: item.id, dbid: item.dbid, target: 0n, amount,
                    dest: { x: 0, y: 0, z: 0 }, loc: { x: 0, y: 0, z: 0 }, w: 0,
                    unk1: 0, unk2: 0, unk3: 0, unk4: false
                })) return;
            } catch (error) {
                mod.warn(String(error));
            }
            stopRegistration('Could not send the card registration request. Registration stopped.');
            return;
        }
        stopRegistration('Card registration complete.');
    }

    const collectionError = unavailable.protocol || unavailable.collection;
    const fusionError = unavailable.protocol || unavailable.fusion;
    const registerError = collectionError || unavailable.register;
    const fusion = !fusionError && createFusion(mod, () => collection, freeSlots, isCard, COLLECTION_LIMIT, message);

    if (!collectionError) {
        mod.hook('S_CARD_DATA', 1, INCOMING, ({ gameId, cards }) => {
            if (gameId === game.me.gameId) collection = new Map(cards.map(({ id, num }) => [id, num]));
        });
        mod.hook('S_REGISTER_CARD', 1, INCOMING, ({ id, num }) => {
            if (!collection) return;
            collection.set(id, num);
            const pending = registration?.pending;
            if (pending?.id !== id) return;
            if (num !== pending.count) return stopRegistration('The registered card count did not match the request. Registration stopped.');
            registration.pending = null;
            schedule(registerNext, REGISTER_DELAY);
        });
    }
    if (!registerError) {
        mod.hook('C_USE_ITEM', 3, OUTGOING, ({ id }) => {
            if (registration && inventory.bagOrPocketItems.some(item => item.id === id && isCard(item))) {
                stopRegistration('Manual card use detected. Automatic registration stopped.');
            }
        });
    }

    function startRegistration() {
        if (registerError) return message(`Registration is unavailable. ${registerError}`);
        if (fusion?.busy || registration) return message('Another card operation is already running.');
        if (!collection || !game.me.gameId || freeSlots() === null) {
            return message('Wait for your character, collection, and inventory to load.');
        }
        registration = { stacks: inventory.bagOrPocketItems.filter(isCard).map(item => item.dbid), pending: null };
        registerNext();
    }

    function leave() {
        stopRegistration();
        if (fusion) fusion.dispose();
        collection = null;
        checkCollection = true;
    }

    function showUi() {
        const status = fusion?.busy ? 'Fusion running' : (registration ? 'Registering fragments' : 'Idle');
        const checkColor = checkCollection ? '#4de19c' : '#fe6f5e';
        const items = [
            { text: '<font color="#cccccc" size="+22">Card Fusion</font><br>' },
            { text: `<font color="#cccccc" size="+18">Status:</font> <font color="#5da8ce" size="+18">${status}</font><br>` },
            { text: `<font color="#cccccc" size="+18">Collection check:</font> <font color="${checkColor}" size="+18">${checkCollection ? 'ON' : 'OFF'}</font><br>` },
            { text: `<font color="#cccccc" size="+16">Collection data: ${collection ? 'loaded' : 'not loaded'}</font><br>` }
        ];
        if (fusionError) items.push({ text: `<font color="#fe6f5e" size="+16">Fusion unavailable: ${fusionError}</font><br>` });
        if (registerError) items.push({ text: `<font color="#fe6f5e" size="+16">Registration unavailable: ${registerError}</font><br>` });
        if (collectionError) items.push({ text: `<font color="#fe6f5e" size="+16">Collection check unavailable: ${collectionError}</font><br>` });
        items.push(
            { text: '<br><font color="#cccccc" size="+20">Fuse cards:</font><br>' },
            { text: '<font color="#4de19c" size="+20">[Common]</font>', command: 'fuse 1' },
            { text: '&nbsp;&nbsp;&nbsp;' },
            { text: '<font color="#4de19c" size="+20">[Uncommon]</font>', command: 'fuse 2' },
            { text: '&nbsp;&nbsp;&nbsp;' },
            { text: '<font color="#4de19c" size="+20">[Rare]</font>', command: 'fuse 3' },
            { text: '<br><br><font color="#cccccc" size="+20">Actions:</font><br>' },
            { text: '<font color="#5da8ce" size="+20">[Register fragments]</font>', command: 'fuse register' },
            { text: '&nbsp;&nbsp;&nbsp;' },
            { text: '<font color="#fe6f5e" size="+20">[Stop]</font>', command: 'fusestop' },
            { text: '<br><br>' },
            { text: `<font color="${checkColor}" size="+20">[Collection check: ${checkCollection ? 'ON' : 'OFF'}]</font>`, command: 'fuse collection; fuseui' },
            { text: '&nbsp;&nbsp;&nbsp;' },
            { text: '<font color="#9966cc" size="+20">[Refresh]</font>', command: 'fuseui' }
        );

        let body = '';
        for (const item of items) {
            if (body.length >= 20000) {
                body += 'Gui data limit exceeded, some values may be missing.';
                break;
            }
            if (item.command) body += `<a href="admincommand:/@${item.command};">${item.text}</a>`;
            else body += item.text;
        }
        mod.send('S_ANNOUNCE_UPDATE_NOTIFICATION', 1, { id: 0, title: '<font>Card Fusion</font>', body });
    }

    const ownCommands = new Set(['fuse', 'fusestop', 'fuseui', 'cardfusion']);
    mod.hook('C_CONFIRM_UPDATE_NOTIFICATION', 'raw', { order: 100010 }, () => false);
    mod.hook('C_ADMIN', 1, { order: 100010, filter: { fake: false, silenced: false, modified: null } }, event => {
        const parts = event.command.split(';').map(cmd => cmd.trim()).filter(Boolean);
        if (parts.length === 0 || !parts.every(cmd => ownCommands.has(cmd.split(/\s+/)[0].toLowerCase()))) return;
        for (const cmd of parts) {
            try {
                command.exec(cmd);
            } catch (error) {
                mod.error ? mod.error(error) : console.error(error);
            }
        }
        return false;
    });

    game.on('leave_game', leave);
    command.add('fuse', (...args) => {
        const [choice = '3', label] = args;
        if (args.length === 1 && choice.toLowerCase() === 'ui') return showUi();
        if (args.length === 1 && choice.toLowerCase() === 'collection') {
            const error = fusionError || collectionError;
            if (error) return message(`Collection check is unavailable. ${error}`);
            if (fusion.busy) return message('Use fusestop before changing the collection check.');
            checkCollection = !checkCollection;
            return message(checkCollection
                ? `Collection check is on. Fusion requires ${COLLECTION_LIMIT} registered copies per card type.`
                : 'Collection check is off. Fusion can use fragments of unregistered cards.');
        }
        if (args.length === 1 && choice.toLowerCase() === 'register') return startRegistration();
        const grade = Number(choice) - 1;
        const expectedLabel = label?.toLowerCase() === 'uncommong' ? 'uncommon' : label?.toLowerCase();
        if (args.length > 2 || !/^[1-3]$/.test(choice) || (label && expectedLabel !== RARITY_NAMES[grade])) {
            return message('Use fuse 1 for common, fuse 2 for uncommon, or fuse 3 for rare. Use fuse collection to toggle the collection check. Use fuse register to register fragments.');
        }
        if (fusionError) return message(`Fusion is unavailable. ${fusionError}`);
        if (registration) return message('Card registration is already running.');
        fusion.start(grade, checkCollection);
    });
    command.add('fusestop', () => {
        if (fusion) fusion.stop();
    });
    command.add('fuseui', showUi);
    command.add('cardfusion', {
        $default() { message('fuse 1 (common), fuse 2 (uncommon), fuse 3 (rare), fuse collection (toggle collection check), fuse register (register fragments), fusestop (stop fusion), fuseui (open the UI).'); },
        ui() {
            showUi();
        },
        register() {
            startRegistration();
        },
        stop() {
            if (registration) stopRegistration('Card registration stopped.');
            else if (fusion) fusion.stop();
        }
    });

    this.destructor = () => {
        stopRegistration();
        if (fusion) fusion.destroy();
        collection = null;
        game.off('leave_game', leave);
    };
};
