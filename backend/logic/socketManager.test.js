const jwt = require('jsonwebtoken');
const socketManager = require('./socketManager');
const gameModel = require('../data/gameModel');
const roomModel = require('../data/roomModel');

function crearMockIO() {
    const middlewares = [];
    const handlers = {};
    const emittedRooms = {};

    const to = (room) => ({
        emit: (event, data) => {
            if (!emittedRooms[room]) emittedRooms[room] = [];
            emittedRooms[room].push({ event, data });
        }
    });

    const io = {
        use: (fn) => middlewares.push(fn),
        on: (event, fn) => {
            handlers[event] = fn;
        },
        to,
        _middlewares: middlewares,
        _handlers: handlers,
        _emittedRooms: emittedRooms
    };

    return io;
}

function crearMockSocket(user) {
    const events = {};
    const joined = [];
    const left = [];
    const selfEmitted = [];

    return {
        user,
        handshake: { auth: {}, headers: {} },
        join: (room) => joined.push(room),
        leave: (room) => left.push(room),
        on: (event, fn) => {
            events[event] = fn;
        },
        emit: (event, data) => selfEmitted.push({ event, data }),
        _events: events,
        _joined: joined,
        _left: left,
        _selfEmitted: selfEmitted
    };
}

describe('Pruebas Unitarias de Tiempo Real (socketManager)', () => {
    const secretOriginal = process.env.JWT_SECRET;
    let consoleLogSpy;

    beforeAll(() => {
        process.env.JWT_SECRET = process.env.JWT_SECRET || 'secreto-socket-test';
        consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    });

    beforeEach(async () => {
        await gameModel.limpiarPartidas();
        await roomModel.limpiarSalas();
    });

    afterEach(() => {
        socketManager.limpiarTemporizadoresNope();
        jest.useRealTimers();
    });

    afterAll(async () => {
        await gameModel.limpiarPartidas();
        await roomModel.limpiarSalas();
        process.env.JWT_SECRET = secretOriginal;
        consoleLogSpy.mockRestore();
    });

    test('autenticarSocketMiddleware acepta un JWT válido en handshake.auth.token y adjunta socket.user', () => {
        const token = jwt.sign({ id: 'u1', username: 'michi1', rol: 'user' }, process.env.JWT_SECRET);
        const socket = { handshake: { auth: { token }, headers: {} } };
        const next = jest.fn();

        socketManager.autenticarSocketMiddleware(socket, next);

        expect(next).toHaveBeenCalledWith();
        expect(socket.user.id).toBe('u1');
        expect(socket.user.username).toBe('michi1');
    });

    test('autenticarSocketMiddleware acepta un JWT válido en cabecera Authorization Bearer', () => {
        const token = jwt.sign({ id: 'u2', username: 'michi2', rol: 'user' }, process.env.JWT_SECRET);
        const socket = { handshake: { auth: {}, headers: { authorization: `Bearer ${token}` } } };
        const next = jest.fn();

        socketManager.autenticarSocketMiddleware(socket, next);

        expect(next).toHaveBeenCalledWith();
        expect(socket.user.id).toBe('u2');
    });

    test('autenticarSocketMiddleware rechaza conexiones sin token o con token inválido', () => {
        const socketSinToken = { handshake: { auth: {}, headers: {} } };
        const nextSinToken = jest.fn();
        socketManager.autenticarSocketMiddleware(socketSinToken, nextSinToken);
        expect(nextSinToken.mock.calls[0][0]).toBeInstanceOf(Error);
        expect(nextSinToken.mock.calls[0][0].message).toContain('Token no proporcionado');

        const socketInvalido = { handshake: { auth: { token: 'token.falso.123' }, headers: {} } };
        const nextInvalido = jest.fn();
        socketManager.autenticarSocketMiddleware(socketInvalido, nextInvalido);
        expect(nextInvalido.mock.calls[0][0]).toBeInstanceOf(Error);
        expect(nextInvalido.mock.calls[0][0].message).toContain('Token inválido');
    });

    test('emitirEstadoPartidaPorJugador envía a cada usuario únicamente su vistaJugador segura', async () => {
        const io = crearMockIO();
        socketManager.configurarSocketIO(io);

        const partida = await gameModel.crearPartidaDatos({
            codigoSala: 'SOCK01',
            estado: 'PLAYING',
            jugadores: [
                { userId: 'u1', username: 'p1', mano: ['SKIP', 'DEFUSE'], vivo: true },
                { userId: 'u2', username: 'p2', mano: ['ATTACK', 'CAT_1'], vivo: true }
            ],
            mazo: ['BOMB', 'FAVOR'],
            descartes: [],
            turnoActualIndex: 0,
            turnoActualUserId: 'u1',
            turnosPendientes: 1
        });

        socketManager.emitirEstadoPartidaPorJugador(partida, { evento: 'SYNC' });

        const eventoU1 = io._emittedRooms['user:u1'][0];
        const eventoU2 = io._emittedRooms['user:u2'][0];

        expect(eventoU1.event).toBe('game:state');
        expect(eventoU1.data.vistaJugador.miMano).toEqual(['SKIP', 'DEFUSE']);
        expect(eventoU1.data.vistaJugador.mazo).toBeUndefined();
        expect(eventoU1.data.vistaJugador.jugadores[1].mano).toBeUndefined();

        expect(eventoU2.event).toBe('game:state');
        expect(eventoU2.data.vistaJugador.miMano).toEqual(['ATTACK', 'CAT_1']);
        expect(eventoU2.data.vistaJugador.jugadores[0].mano).toBeUndefined();
    });

    test('Evento game:play_card con SEE_FUTURE abre ventana NOPE y tras 5 s emite game:future_cards en privado', async () => {
        jest.useFakeTimers();
        const io = crearMockIO();
        socketManager.configurarSocketIO(io);

        await gameModel.crearPartidaDatos({
            codigoSala: 'SOCK02',
            estado: 'PLAYING',
            jugadores: [
                { userId: 'u1', username: 'p1', mano: ['SEE_FUTURE', 'DEFUSE'], vivo: true },
                { userId: 'u2', username: 'p2', mano: ['DEFUSE'], vivo: true }
            ],
            mazo: ['BOMB', 'SKIP', 'FAVOR', 'CAT_1'],
            descartes: [],
            turnoActualIndex: 0,
            turnoActualUserId: 'u1',
            turnosPendientes: 1
        });

        const socketU1 = crearMockSocket({ id: 'u1', username: 'p1' });
        io._handlers.connection(socketU1);
        expect(socketU1._joined).toContain('user:u1');

        const ack = jest.fn();
        await socketU1._events['game:play_card']({ codigoSala: 'SOCK02', tipoCarta: 'SEE_FUTURE' }, ack);

        expect(ack).toHaveBeenCalledWith(expect.objectContaining({ ok: true, evento: 'VENTANA_NOPE_ABIERTA' }));
        expect(io._emittedRooms['room:SOCK02'].map(m => m.event)).toContain('game:nope_window');

        await jest.advanceTimersByTimeAsync(5000);

        const mensajesU1 = io._emittedRooms['user:u1'].map(m => m.event);
        const mensajesU2 = io._emittedRooms['user:u2'].map(m => m.event);

        expect(mensajesU1).toContain('game:future_cards');
        expect(mensajesU1).toContain('game:state');
        expect(mensajesU2.every(e => e === 'game:state')).toBe(true);
        const eventoFuturo = io._emittedRooms['user:u1'].find(m => m.event === 'game:future_cards');
        expect(eventoFuturo.data.cartasFuturo).toEqual(['BOMB', 'SKIP', 'FAVOR']);
    });

    test('Evento game:nope reinicia el temporizador de 5 s y cancela la acción al vencer', async () => {
        jest.useFakeTimers();
        const io = crearMockIO();
        socketManager.configurarSocketIO(io);

        await gameModel.crearPartidaDatos({
            codigoSala: 'SOCK04',
            estado: 'PLAYING',
            jugadores: [
                { userId: 'u1', username: 'p1', mano: ['ATTACK'], vivo: true },
                { userId: 'u2', username: 'p2', mano: ['NOPE', 'DEFUSE'], vivo: true }
            ],
            mazo: ['SKIP', 'BOMB'],
            descartes: [],
            turnoActualIndex: 0,
            turnoActualUserId: 'u1',
            turnosPendientes: 1
        });

        const socketU1 = crearMockSocket({ id: 'u1', username: 'p1' });
        const socketU2 = crearMockSocket({ id: 'u2', username: 'p2' });
        io._handlers.connection(socketU1);
        io._handlers.connection(socketU2);

        const ackPlay = jest.fn();
        await socketU1._events['game:play_card']({ codigoSala: 'SOCK04', tipoCarta: 'ATTACK' }, ackPlay);
        expect(ackPlay).toHaveBeenCalledWith(expect.objectContaining({ ok: true, evento: 'VENTANA_NOPE_ABIERTA' }));

        await jest.advanceTimersByTimeAsync(3000);
        const partidaAntesNope = await gameModel.buscarPorCodigoSala('SOCK04');
        expect(partidaAntesNope.estado).toBe('WAITING_NOPE_WINDOW');

        const ackNope = jest.fn();
        await socketU2._events['game:nope']({ codigoSala: 'SOCK04' }, ackNope);
        expect(ackNope).toHaveBeenCalledWith(expect.objectContaining({
            ok: true,
            evento: 'NOPE_JUGADO',
            canceladaActualmente: true
        }));

        await jest.advanceTimersByTimeAsync(3000);
        const partidaMitadReinicio = await gameModel.buscarPorCodigoSala('SOCK04');
        expect(partidaMitadReinicio.estado).toBe('WAITING_NOPE_WINDOW');

        await jest.advanceTimersByTimeAsync(2000);
        const partidaResuelta = await gameModel.buscarPorCodigoSala('SOCK04');
        expect(partidaResuelta.estado).toBe('PLAYING');
        expect(partidaResuelta.turnoActualUserId).toBe('u1');

        const ultimoEstadoU1 = io._emittedRooms['user:u1'].filter(m => m.event === 'game:state').pop();
        expect(ultimoEstadoU1.data.evento).toBe('ACCION_CANCELADA_POR_NOPE');
    });

    test('Evento game:draw_card procesa el robo de carta, emite game:state y responde ok en ack', async () => {
        const io = crearMockIO();
        socketManager.configurarSocketIO(io);

        await gameModel.crearPartidaDatos({
            codigoSala: 'SOCK03',
            estado: 'PLAYING',
            jugadores: [
                { userId: 'u1', username: 'p1', mano: ['DEFUSE'], vivo: true },
                { userId: 'u2', username: 'p2', mano: ['DEFUSE'], vivo: true }
            ],
            mazo: ['SKIP', 'BOMB'],
            descartes: [],
            turnoActualIndex: 0,
            turnoActualUserId: 'u1',
            turnosPendientes: 1
        });

        const socketU1 = crearMockSocket({ id: 'u1', username: 'p1' });
        io._handlers.connection(socketU1);

        const ack = jest.fn();
        await socketU1._events['game:draw_card']({ codigoSala: 'SOCK03' }, ack);

        expect(ack).toHaveBeenCalledWith(expect.objectContaining({ ok: true, evento: 'CARTA_ROBADA' }));
        expect(io._emittedRooms['user:u1'][0].data.vistaJugador.miMano).toEqual(['DEFUSE', 'SKIP']);
        expect(io._emittedRooms['user:u2'][0].data.vistaJugador.turnoActualUserId).toBe('u2');
    });

    test('Al conectar une el socket al canal lobby y emitirActualizacionLobby difunde lobby:updated', () => {
        const io = crearMockIO();
        socketManager.configurarSocketIO(io);

        const socketU1 = crearMockSocket({ id: 'u1', username: 'p1' });
        io._handlers.connection(socketU1);

        expect(socketU1._joined).toContain('user:u1');
        expect(socketU1._joined).toContain('lobby');

        const salas = [{ codigo: 'ABC123', nombre: 'Mesa 1', estado: 'WAITING' }];
        socketManager.emitirActualizacionLobby(salas);

        expect(io._emittedRooms.lobby).toEqual([
            { event: 'lobby:updated', data: salas }
        ]);
    });

    test('room:subscribe resuelve automáticamente una ventana NOPE expirada tras un reinicio', async () => {
        const io = crearMockIO();
        socketManager.configurarSocketIO(io);

        await roomModel.crearSalaDatos({
            codigo: 'SOCK05',
            nombre: 'Sala Recuperacion',
            hostId: 'u1',
            hostUsername: 'p1',
            maxJugadores: 2,
            estado: 'IN_PROGRESS',
            jugadores: [
                { userId: 'u1', username: 'p1' },
                { userId: 'u2', username: 'p2' }
            ]
        });

        await gameModel.crearPartidaDatos({
            codigoSala: 'SOCK05',
            estado: 'WAITING_NOPE_WINDOW',
            jugadores: [
                { userId: 'u1', username: 'p1', mano: ['DEFUSE'], vivo: true },
                { userId: 'u2', username: 'p2', mano: ['DEFUSE'], vivo: true }
            ],
            mazo: ['BOMB', 'SKIP', 'FAVOR', 'CAT_1'],
            descartes: ['SEE_FUTURE'],
            turnoActualIndex: 0,
            turnoActualUserId: 'u1',
            turnosPendientes: 1,
            accionPendiente: {
                autorUserId: 'u1',
                autorUsername: 'p1',
                tipoCarta: 'SEE_FUTURE',
                nopes: [],
                expiraEn: new Date(Date.now() - 1500).toISOString()
            }
        });

        const socketU1 = crearMockSocket({ id: 'u1', username: 'p1' });
        io._handlers.connection(socketU1);

        const ack = jest.fn();
        await socketU1._events['room:subscribe']({ codigo: 'SOCK05' }, ack);

        expect(ack).toHaveBeenCalledWith(expect.objectContaining({ ok: true }));
        const partidaActual = await gameModel.buscarPorCodigoSala('SOCK05');
        expect(partidaActual.estado).toBe('PLAYING');
        expect(partidaActual.accionPendiente).toBeNull();
        expect(io._emittedRooms['user:u1'].map(m => m.event)).toContain('game:future_cards');
        expect(io._emittedRooms['user:u1'].map(m => m.event)).toContain('game:state');
        expect(socketU1._selfEmitted[0]).toMatchObject({
            event: 'game:state',
            data: { evento: 'SYNC' }
        });
        expect(socketU1._selfEmitted[0].data.vistaJugador.estado).toBe('PLAYING');
    });

    test('room:subscribe reprograma el temporizador restante si una ventana NOPE activa quedó huérfana tras reinicio', async () => {
        jest.useFakeTimers();
        const io = crearMockIO();
        socketManager.configurarSocketIO(io);

        await roomModel.crearSalaDatos({
            codigo: 'SOCK06',
            nombre: 'Sala Ventana Viva',
            hostId: 'u1',
            hostUsername: 'p1',
            maxJugadores: 2,
            estado: 'IN_PROGRESS',
            jugadores: [
                { userId: 'u1', username: 'p1' },
                { userId: 'u2', username: 'p2' }
            ]
        });

        await gameModel.crearPartidaDatos({
            codigoSala: 'SOCK06',
            estado: 'WAITING_NOPE_WINDOW',
            jugadores: [
                { userId: 'u1', username: 'p1', mano: ['DEFUSE'], vivo: true },
                { userId: 'u2', username: 'p2', mano: ['DEFUSE'], vivo: true }
            ],
            mazo: ['BOMB'],
            descartes: ['SKIP'],
            turnoActualIndex: 0,
            turnoActualUserId: 'u1',
            turnosPendientes: 1,
            accionPendiente: {
                autorUserId: 'u1',
                autorUsername: 'p1',
                tipoCarta: 'SKIP',
                nopes: [],
                expiraEn: new Date(Date.now() + 2000).toISOString()
            }
        });

        const socketU2 = crearMockSocket({ id: 'u2', username: 'p2' });
        io._handlers.connection(socketU2);

        const ack = jest.fn();
        await socketU2._events['room:subscribe']({ codigo: 'SOCK06' }, ack);
        expect(ack).toHaveBeenCalledWith(expect.objectContaining({ ok: true }));

        await jest.advanceTimersByTimeAsync(1999);
        const partidaAntes = await gameModel.buscarPorCodigoSala('SOCK06');
        expect(partidaAntes.estado).toBe('WAITING_NOPE_WINDOW');

        await jest.advanceTimersByTimeAsync(1);
        const partidaResuelta = await gameModel.buscarPorCodigoSala('SOCK06');
        expect(partidaResuelta.estado).toBe('PLAYING');
        expect(partidaResuelta.accionPendiente).toBeNull();
        expect(partidaResuelta.turnoActualUserId).toBe('u2');
    });

    test('Evento game:leave abandona limpiamente, cancela temporizadores NOPE pendientes y difunde game:state', async () => {
        jest.useFakeTimers();
        const io = crearMockIO();
        socketManager.configurarSocketIO(io);

        await gameModel.crearPartidaDatos({
            codigoSala: 'SOCK07',
            estado: 'PLAYING',
            jugadores: [
                { userId: 'u1', username: 'p1', mano: ['SKIP'], vivo: true },
                { userId: 'u2', username: 'p2', mano: ['DEFUSE'], vivo: true },
                { userId: 'u3', username: 'p3', mano: ['DEFUSE'], vivo: true }
            ],
            mazo: ['BOMB', 'BOMB', 'CAT_1'],
            descartes: [],
            turnoActualIndex: 0,
            turnoActualUserId: 'u1',
            turnosPendientes: 1
        });

        const socketU1 = crearMockSocket({ id: 'u1', username: 'p1' });
        const socketU2 = crearMockSocket({ id: 'u2', username: 'p2' });
        io._handlers.connection(socketU1);
        io._handlers.connection(socketU2);

        await socketU1._events['game:play_card']({ codigoSala: 'SOCK07', tipoCarta: 'SKIP' }, jest.fn());

        const ackLeave = jest.fn();
        await socketU1._events['game:leave']({ codigoSala: 'SOCK07' }, ackLeave);

        expect(ackLeave).toHaveBeenCalledWith(expect.objectContaining({ ok: true, evento: 'JUGADOR_ABANDONO' }));

        const ultimoEstadoU2 = io._emittedRooms['user:u2'].filter(m => m.event === 'game:state').pop();
        expect(ultimoEstadoU2.data.evento).toBe('JUGADOR_ABANDONO');
        expect(ultimoEstadoU2.data.vistaJugador.estado).toBe('PLAYING');
        expect(ultimoEstadoU2.data.vistaJugador.turnoActualUserId).toBe('u2');

        await jest.advanceTimersByTimeAsync(5000);
        const partidaFinal = await gameModel.buscarPorCodigoSala('SOCK07');
        expect(partidaFinal.estado).toBe('PLAYING');
        expect(partidaFinal.turnoActualUserId).toBe('u2');
    });
});
