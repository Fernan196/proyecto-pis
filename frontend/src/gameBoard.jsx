import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import MichiCard, { INFO_CARTAS } from './michiCard';
import {
    obtenerPartida,
    jugarCarta,
    robarCarta,
    reinsertarBomba,
    jugarNope,
    abandonarPartida
} from './services/api';
import {
    conectarSocket,
    suscribirSalaSocket,
    desuscribirSalaSocket
} from './services/socket';
import {
    isSoundEnabled,
    setSoundEnabled,
    playSoundEffect
} from './services/soundEffects';

const TIPOS_GATO = ['CAT_1', 'CAT_2', 'CAT_3', 'CAT_4'];
const TIPOS_CON_OBJETIVO = ['FAVOR', ...TIPOS_GATO];
const CARTAS_PEDIBLES = Object.keys(INFO_CARTAS).filter(t => t !== 'BOMB');
const DURACION_VENTANA_NOPE_MS = 5000;

export default function GameBoard() {
    const { codigo } = useParams();
    const codigoNorm = (codigo || '').trim().toUpperCase();
    const navigate = useNavigate();

    const [user, setUser] = useState(null);
    const [vista, setVista] = useState(null);
    const [loading, setLoading] = useState(true);
    const [accionEnCurso, setAccionEnCurso] = useState(false);
    const [error, setError] = useState('');
    const [cartasFuturo, setCartasFuturo] = useState([]);
    const [cartaPendienteObjetivo, setCartaPendienteObjetivo] = useState(null);
    const [modoCombo, setModoCombo] = useState(2);
    const [cartaPedida, setCartaPedida] = useState('DEFUSE');
    const [posicionBomba, setPosicionBomba] = useState(0);
    const [mostrarModalFinal, setMostrarModalFinal] = useState(false);
    const [mostrarModalReglas, setMostrarModalReglas] = useState(false);
    const [mostrarModalAbandonar, setMostrarModalAbandonar] = useState(false);
    const [msRestantesNope, setMsRestantesNope] = useState(0);
    const [sonidoActivo, setSonidoActivo] = useState(() => isSoundEnabled());
    const [impacto, setImpacto] = useState(null);
    const [animMesa, setAnimMesa] = useState('');

    const timerImpactoRef = useRef(null);
    const timerAnimMesaRef = useRef(null);

    const lanzarImpacto = useCallback((titulo, detalle = '', tono = 'info', claseMesa = '') => {
        clearTimeout(timerImpactoRef.current);
        setImpacto({ id: Date.now(), titulo, detalle, tono });
        timerImpactoRef.current = setTimeout(() => {
            setImpacto(null);
        }, 2100);

        if (claseMesa) {
            clearTimeout(timerAnimMesaRef.current);
            setAnimMesa('');
            requestAnimationFrame(() => setAnimMesa(claseMesa));
            timerAnimMesaRef.current = setTimeout(() => setAnimMesa(''), 700);
        }
    }, []);

    useEffect(() => () => {
        clearTimeout(timerImpactoRef.current);
        clearTimeout(timerAnimMesaRef.current);
    }, []);

    const procesarEfectoEvento = useCallback((evento, tipoCarta, payload = {}) => {
        if (!evento || evento === 'SYNC') return;

        if (evento === 'VENTANA_NOPE_ABIERTA') {
            playSoundEffect('play');
            const nombre = INFO_CARTAS[tipoCarta]?.nombre || tipoCarta;
            lanzarImpacto(`🃏 ${nombre}`, 'Ventana de ¡Alto ahí! abierta (5 s)', 'info');
            return;
        }
        if (evento === 'NOPE_JUGADO') {
            if (payload.canceladaActualmente) {
                playSoundEffect('nope');
                lanzarImpacto('✋ ¡ALTO AHÍ!', 'Jugada cancelada provisionalmente', 'danger', 'boom');
            } else {
                playSoundEffect('yup');
                lanzarImpacto('⚡ ¡YUP!', 'Contra-Stop activado: la jugada vuelve', 'success', 'reverse');
            }
            return;
        }
        if (evento === 'ACCION_CANCELADA_POR_NOPE') {
            playSoundEffect('nope');
            const nombre = INFO_CARTAS[tipoCarta]?.nombre || tipoCarta;
            lanzarImpacto('🚫 Jugada anulada', `${nombre} quedó bloqueada por ¡Alto ahí!`, 'danger');
            return;
        }
        if (evento === 'MAZO_BARAJADO') {
            playSoundEffect('shuffle');
            lanzarImpacto('🌪️ Terremoto en el Arenero', 'El mazo ha sido barajado', 'warn', 'shuffle');
            return;
        }
        if (evento === 'CARTA_JUGADA' && tipoCarta === 'REVERSE') {
            playSoundEffect('reverse');
            lanzarImpacto('🔄 Giro Gatuno', 'El sentido de rotación ha cambiado', 'info', 'reverse');
            return;
        }
        if (evento === 'CARTA_JUGADA' && tipoCarta === 'ATTACK') {
            playSoundEffect('play');
            lanzarImpacto('⚔️ ¡Emboscada Felina!', 'Turnos acumulados (+2)', 'warn', 'reverse');
            return;
        }
        if (evento === 'VISION_FUTURO') {
            playSoundEffect('play');
            lanzarImpacto('🔮 Visión Felina', '3 cartas superiores reveladas en privado', 'info');
            return;
        }
        if (evento === 'CARTA_ROBADA') {
            playSoundEffect('draw');
            lanzarImpacto('🃏 Carta robada', 'El turno avanza', 'info', 'draw');
            return;
        }
        if (evento === 'BOMBA_DESACTIVADA_PENDIENTE_POSICION') {
            playSoundEffect('defuse');
            lanzarImpacto('🔫 Puntero Láser', '¡Michi Explosivo desactivado!', 'success', 'boom');
            return;
        }
        if (evento === 'BOMBA_DESACTIVADA') {
            playSoundEffect('defuse');
            lanzarImpacto('💣 Bomba escondida', 'El Michi Explosivo volvió al mazo', 'success', 'shuffle');
            return;
        }
        if (evento === 'JUGADOR_ELIMINADO') {
            playSoundEffect('bomb');
            lanzarImpacto('💥 ¡BOOM!', 'Un Michi Explosivo ha detonado', 'danger', 'boom');
            return;
        }
        if (evento === 'JUGADOR_ABANDONO' || evento === 'PARTIDA_FINALIZADA_POR_ABANDONO') {
            playSoundEffect('nope');
            lanzarImpacto('🚪 Jugador retirado', 'Se ajustó el mazo automáticamente', 'warn');
        }
    }, [lanzarImpacto]);

    const cargarPartida = useCallback(async (token) => {
        try {
            const data = await obtenerPartida(codigoNorm, token);
            setVista(data);
            setError('');
        } catch (err) {
            setError(err.message || 'No se pudo cargar la partida');
        } finally {
            setLoading(false);
        }
    }, [codigoNorm]);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        const token = localStorage.getItem('token');

        if (!storedUser || !token) {
            navigate('/login');
            return;
        }

        setUser(JSON.parse(storedUser));
        cargarPartida(token);

        const socket = conectarSocket(token);
        if (socket) {
            suscribirSalaSocket(codigoNorm);
        }

        const onGameState = (payload) => {
            if (payload?.vistaJugador?.codigoSala === codigoNorm) {
                setVista(payload.vistaJugador);
                setError('');
                if (payload.vistaJugador.estado !== 'WAITING_DEFUSE_INSERT') {
                    setPosicionBomba(0);
                }
                procesarEfectoEvento(payload.evento, payload.tipoCarta, payload);
                if (payload.vistaJugador.estado === 'FINISHED') {
                    playSoundEffect('victory');
                }
            }
        };

        const onNopeWindow = (payload) => {
            if (payload?.codigoSala === codigoNorm && payload?.accionPendiente) {
                setVista(prev => prev ? {
                    ...prev,
                    estado: 'WAITING_NOPE_WINDOW',
                    accionPendiente: payload.accionPendiente
                } : prev);
            }
        };

        const onFutureCards = (payload) => {
            if (payload?.codigoSala === codigoNorm && Array.isArray(payload?.cartasFuturo)) {
                setCartasFuturo(payload.cartasFuturo);
            }
        };

        socket?.on('game:state', onGameState);
        socket?.on('game:nope_window', onNopeWindow);
        socket?.on('game:future_cards', onFutureCards);

        return () => {
            socket?.off('game:state', onGameState);
            socket?.off('game:nope_window', onNopeWindow);
            socket?.off('game:future_cards', onFutureCards);
            desuscribirSalaSocket(codigoNorm);
        };
    }, [codigoNorm, navigate, cargarPartida, procesarEfectoEvento]);

    useEffect(() => {
        if (vista?.estado === 'FINISHED') {
            setMostrarModalFinal(true);
            setMostrarModalAbandonar(false);
        } else {
            setMostrarModalFinal(false);
        }
    }, [vista?.estado]);

    useEffect(() => {
        if (vista?.estado !== 'WAITING_NOPE_WINDOW' || !vista?.accionPendiente?.expiraEn) {
            setMsRestantesNope(0);
            return undefined;
        }

        const expiraMs = new Date(vista.accionPendiente.expiraEn).getTime();
        const actualizar = () => {
            setMsRestantesNope(Math.max(0, expiraMs - Date.now()));
        };
        actualizar();
        const intervalId = setInterval(actualizar, 50);
        return () => clearInterval(intervalId);
    }, [vista?.estado, vista?.accionPendiente?.expiraEn, vista?.accionPendiente?.totalNopes]);

    const currentUserId = String(user?.id || user?._id || '');
    const esMiTurno = Boolean(
        vista
        && vista.estado === 'PLAYING'
        && String(vista.turnoActualUserId) === currentUserId
    );
    const estoyDesactivando = Boolean(
        vista
        && vista.estado === 'WAITING_DEFUSE_INSERT'
        && String(vista.jugadorDesactivando) === currentUserId
    );
    const enVentanaNope = Boolean(
        vista
        && vista.estado === 'WAITING_NOPE_WINDOW'
        && vista.accionPendiente
    );

    const miJugador = vista?.jugadores?.find(j => String(j.userId) === currentUserId);
    const jugadorEnTurno = vista?.jugadores?.find(
        j => String(j.userId) === String(vista?.turnoActualUserId)
    );
    const rivales = vista?.jugadores?.filter(j => String(j.userId) !== currentUserId) || [];
    const rivalesConCartas = rivales.filter(j => j.vivo && j.numCartas > 0);

    const conteoCartas = (vista?.miMano || []).reduce((acc, tipo) => {
        acc[tipo] = (acc[tipo] || 0) + 1;
        return acc;
    }, {});

    const copiasNope = conteoCartas.NOPE || 0;
    const puedoJugarNope = Boolean(
        miJugador?.vivo
        && enVentanaNope
        && copiasNope > 0
        && msRestantesNope > 0
        && !accionEnCurso
    );

    const toggleSonido = () => {
        const nuevoEstado = !sonidoActivo;
        setSonidoActivo(nuevoEstado);
        setSoundEnabled(nuevoEstado);
        if (nuevoEstado) {
            playSoundEffect('flip');
        }
    };

    const ejecutarJugarCarta = async (tipoCarta, objetivoUserId = null, opciones = {}) => {
        const token = localStorage.getItem('token');
        setError('');
        setAccionEnCurso(true);
        try {
            const res = await jugarCarta(codigoNorm, tipoCarta, objetivoUserId, token, opciones);
            if (res?.vistaJugador) {
                setVista(res.vistaJugador);
            }
            if (res?.evento === 'VISION_FUTURO' && Array.isArray(res?.cartasFuturo)) {
                setCartasFuturo(res.cartasFuturo);
            }
            setCartaPendienteObjetivo(null);
        } catch (err) {
            setError(err.message);
        } finally {
            setAccionEnCurso(false);
        }
    };

    const handlePulsarCarta = (tipo) => {
        if (!esMiTurno || accionEnCurso) return;
        if (tipo === 'DEFUSE' || tipo === 'BOMB' || tipo === 'NOPE') return;

        if (TIPOS_CON_OBJETIVO.includes(tipo)) {
            if (rivalesConCartas.length === 0) {
                setError('No hay ningún rival vivo con cartas para robar.');
                return;
            }

            const esGato = TIPOS_GATO.includes(tipo);
            const copias = conteoCartas[tipo] || 0;

            if (esGato && copias >= 3) {
                setModoCombo(3);
                setCartaPedida('DEFUSE');
                setCartaPendienteObjetivo(tipo);
                return;
            }

            if (rivalesConCartas.length === 1) {
                ejecutarJugarCarta(tipo, rivalesConCartas[0].userId, esGato ? { cantidad: 2 } : {});
                return;
            }

            setModoCombo(2);
            setCartaPendienteObjetivo(tipo);
            return;
        }

        ejecutarJugarCarta(tipo, null);
    };

    const handleJugarNope = async () => {
        if (!puedoJugarNope) return;
        const token = localStorage.getItem('token');
        setError('');
        setAccionEnCurso(true);
        try {
            const res = await jugarNope(codigoNorm, token);
            if (res?.vistaJugador) {
                setVista(res.vistaJugador);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setAccionEnCurso(false);
        }
    };

    const handleRobar = async () => {
        if (!esMiTurno || accionEnCurso) return;
        const token = localStorage.getItem('token');
        setError('');
        setCartasFuturo([]);
        setAccionEnCurso(true);
        try {
            const res = await robarCarta(codigoNorm, undefined, token);
            if (res?.vistaJugador) {
                setVista(res.vistaJugador);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setAccionEnCurso(false);
        }
    };

    const handleReinsertarBomba = async (indice) => {
        if (!estoyDesactivando || accionEnCurso) return;
        const token = localStorage.getItem('token');
        setError('');
        setAccionEnCurso(true);
        try {
            const res = await reinsertarBomba(codigoNorm, Number(indice), token);
            if (res?.vistaJugador) {
                setVista(res.vistaJugador);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setAccionEnCurso(false);
        }
    };

    const handleConfirmarAbandono = async () => {
        const token = localStorage.getItem('token');
        setError('');
        setAccionEnCurso(true);
        try {
            await abandonarPartida(codigoNorm, token);
            setMostrarModalAbandonar(false);
            navigate('/dashboard');
        } catch (err) {
            setError(err.message);
            setMostrarModalAbandonar(false);
        } finally {
            setAccionEnCurso(false);
        }
    };

    const maxIndiceMazo = Math.max(0, vista?.cartasRestantesMazo || 0);
    const posicionBombaSegura = Math.min(Math.max(0, Number(posicionBomba) || 0), maxIndiceMazo);
    const soyGanador = Boolean(
        vista?.estado === 'FINISHED' && String(vista?.ganadorId || vista?.ganadorUserId) === currentUserId
    );
    const numCapasMazo = Math.min(5, Math.max(1, Math.ceil((vista?.cartasRestantesMazo || 0) / 8)));
    const progresoNopePct = Math.min(100, Math.max(0, (msRestantesNope / DURACION_VENTANA_NOPE_MS) * 100));
    const segundosNopeTexto = (msRestantesNope / 1000).toFixed(1);
    const totalMano = vista?.miMano?.length || 0;
    const copiasCartaModal = cartaPendienteObjetivo ? (conteoCartas[cartaPendienteObjetivo] || 0) : 0;

    if (loading) {
        return (
            <div className="dashboard-container">
                <div className="welcome-card" style={{ textAlign: 'center' }}>
                    Cargando mesa 3D de Michis Explosivos...
                </div>
            </div>
        );
    }

    return (
        <div>
            <nav className="dashboard-nav">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div className="brand-badge">ME</div>
                    <div>
                        <h2 style={{ fontSize: '0.95rem', fontWeight: 700 }}>
                            Michis Explosivos · Sala #{codigoNorm}
                        </h2>
                        <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                            {vista?.estado === 'FINISHED'
                                ? 'Partida finalizada'
                                : enVentanaNope
                                    ? '⏳ Ventana de reacción ¡Alto ahí! abierta...'
                                    : esMiTurno
                                        ? `¡Es tu turno! (${vista?.turnosPendientes || 1} pendiente${vista?.turnosPendientes > 1 ? 's' : ''})`
                                        : `Turno de ${jugadorEnTurno?.username || '...'}`}
                        </span>
                    </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                    {miJugador && (
                        <span className={`status-badge ${miJugador.vivo ? 'status-active' : 'status-eliminated'}`}>
                            {miJugador.vivo ? '● En juego' : '✕ Explotado'}
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={toggleSonido}
                        className="btn-action"
                        style={{
                            background: sonidoActivo ? 'rgba(16, 185, 129, 0.16)' : 'rgba(148, 163, 184, 0.14)',
                            color: sonidoActivo ? '#6ee7b7' : '#94a3b8',
                            border: `1px solid ${sonidoActivo ? 'rgba(16, 185, 129, 0.35)' : 'rgba(148, 163, 184, 0.25)'}`
                        }}
                    >
                        {sonidoActivo ? '🔊 Sonido' : '🔇 Silencio'}
                    </button>
                    <button
                        type="button"
                        onClick={() => setMostrarModalReglas(true)}
                        className="btn-action"
                        style={{ background: 'rgba(99, 102, 241, 0.2)', color: '#c7d2fe', border: '1px solid rgba(99, 102, 241, 0.35)' }}
                    >
                        📖 Reglas y Cartas
                    </button>
                    {miJugador?.vivo && vista?.estado !== 'FINISHED' && (
                        <button
                            type="button"
                            onClick={() => setMostrarModalAbandonar(true)}
                            disabled={accionEnCurso}
                            className="btn-action btn-danger-outline"
                        >
                            🚪 Abandonar
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        className="btn-action"
                        style={{ background: 'rgba(255,255,255,0.08)', color: '#e2e8f0' }}
                    >
                        Lobby
                    </button>
                </div>
            </nav>

            <main className="game-container">
                {error && (
                    <div className="alert alert-error">
                        <span>{error}</span>
                    </div>
                )}

                {vista?.estado === 'FINISHED' && (
                    <div className="game-banner game-banner-victory">
                        <div>
                            <h3>🏆 ¡{vista.ganadorUsername} ha ganado la partida!</h3>
                            <p>Los demás jugadores han quedado eliminados o abandonaron la mesa.</p>
                        </div>
                        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                onClick={() => setMostrarModalFinal(true)}
                                className="btn-action"
                                style={{ background: 'rgba(255,255,255,0.12)', color: '#f8fafc', padding: '0.55rem 0.9rem' }}
                            >
                                Ver resumen
                            </button>
                            <button
                                type="button"
                                onClick={() => navigate('/dashboard')}
                                className="btn-primary"
                                style={{ width: 'auto', marginTop: 0 }}
                            >
                                Volver al Lobby y Ranking
                            </button>
                        </div>
                    </div>
                )}

                {vista?.estado === 'WAITING_DEFUSE_INSERT' && !estoyDesactivando && (
                    <div className="game-banner game-banner-info">
                        <span>⏳ {jugadorEnTurno?.username || 'Un jugador'} está escondiendo un Michi Explosivo en el mazo...</span>
                    </div>
                )}

                {enVentanaNope && (
                    <section className={`nope-reaction-banner ${vista.accionPendiente.canceladaActualmente ? 'is-cancelled' : 'is-active'}`} aria-live="polite">
                        <div className="nope-reaction-top">
                            <div className="nope-reaction-info">
                                <span className="nope-tag">
                                    {vista.accionPendiente.canceladaActualmente
                                        ? `✋ CANCELADA (${vista.accionPendiente.totalNopes} ¡Alto ahí!)`
                                        : vista.accionPendiente.totalNopes > 0
                                            ? `⚡ ¡YUP! REACTIVADA (${vista.accionPendiente.totalNopes})`
                                            : '⏳ VENTANA DE REACCIÓN ABIERTA'}
                                </span>
                                <p className="nope-summary">
                                    <strong>{vista.accionPendiente.autorUsername}</strong> jugó{' '}
                                    <strong>{INFO_CARTAS[vista.accionPendiente.tipoCarta]?.nombre || vista.accionPendiente.tipoCarta}</strong>
                                    {vista.accionPendiente.cantidad === 3 && vista.accionPendiente.cartaPedida
                                        ? ` (x3 pidiendo ${INFO_CARTAS[vista.accionPendiente.cartaPedida]?.nombre || vista.accionPendiente.cartaPedida})`
                                        : ''}
                                    {vista.accionPendiente.objetivoUsername
                                        ? ` sobre ${vista.accionPendiente.objetivoUsername}`
                                        : ''}
                                </p>
                            </div>

                            <div className="nope-reaction-controls">
                                <span className="nope-countdown-pill">
                                    {segundosNopeTexto} s
                                </span>

                                {puedoJugarNope ? (
                                    <button
                                        type="button"
                                        onClick={handleJugarNope}
                                        className={`nope-stop-btn ${vista.accionPendiente.canceladaActualmente ? 'is-yup' : ''}`}
                                    >
                                        {vista.accionPendiente.canceladaActualmente
                                            ? `⚡ ¡YUP! Reactivar (${copiasNope})`
                                            : `✋ ¡ALTO AHÍ! Stop (${copiasNope})`}
                                    </button>
                                ) : (
                                    <span className="nope-no-card-hint">
                                        {copiasNope > 0 ? 'Resolviendo...' : 'Sin carta ¡Alto ahí!'}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="nope-progress-track" aria-hidden="true">
                            <div
                                className="nope-progress-fill"
                                style={{ width: `${progresoNopePct}%` }}
                            />
                        </div>
                    </section>
                )}

                {vista && (
                    <div className="game-layout">
                        <div className="game-main">
                            {/* Rivales */}
                            <section className="rivals-bar">
                                {rivales.map((rival) => {
                                    const turnoRival = vista.estado !== 'FINISHED'
                                        && String(vista.turnoActualUserId) === String(rival.userId);
                                    return (
                                        <div
                                            key={rival.userId}
                                            className={`rival-card ${turnoRival ? 'rival-card-active' : ''} ${!rival.vivo ? 'rival-card-dead' : ''}`}
                                        >
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                                                <strong>{rival.username}</strong>
                                                <span className={`status-badge ${rival.vivo ? 'status-active' : 'status-eliminated'}`}>
                                                    {rival.vivo ? 'Vivo' : 'Fuera'}
                                                </span>
                                            </div>
                                            <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                                                🃏 {rival.numCartas} {rival.numCartas === 1 ? 'carta' : 'cartas'}
                                            </span>
                                            {turnoRival && (
                                                <span style={{ fontSize: '0.75rem', color: '#fbbf24', fontWeight: 700 }}>
                                                    ▶ En turno ({vista.turnosPendientes})
                                                </span>
                                            )}
                                        </div>
                                    );
                                })}
                            </section>

                            {/* Mesa central 3D: Sentido, Mazo apilado y Descartes */}
                            <section className={`table-center table-3d-stage ${animMesa ? `table-anim-${animMesa}` : ''}`}>
                                <div className="table-meta-bar">
                                    <span className={`direction-pill ${vista.direccionTurno === -1 ? 'is-reverse' : ''}`}>
                                        {vista.direccionTurno === -1 ? '↺ Sentido antihorario' : '↻ Sentido horario'}
                                    </span>
                                    {impacto && (
                                        <div key={impacto.id} className={`impact-toast impact-${impacto.tono}`} role="status">
                                            <strong>{impacto.titulo}</strong>
                                            {impacto.detalle && <span>{impacto.detalle}</span>}
                                        </div>
                                    )}
                                    <span className="turns-pill">
                                        Turnos en curso: <strong>{vista.turnosPendientes}</strong>
                                    </span>
                                </div>

                                <div className="table-3d-viewport">
                                    <div className="table-3d-surface">
                                        <div className="table-piles-grid">
                                            <div className="deck-panel">
                                                <span className="deck-label">MAZO DE ROBO 3D</span>
                                                <div
                                                    role={esMiTurno && !accionEnCurso ? 'button' : undefined}
                                                    tabIndex={esMiTurno && !accionEnCurso ? 0 : undefined}
                                                    onClick={esMiTurno && !accionEnCurso ? handleRobar : undefined}
                                                    onKeyDown={(e) => {
                                                        if ((e.key === 'Enter' || e.key === ' ') && esMiTurno && !accionEnCurso) {
                                                            e.preventDefault();
                                                            handleRobar();
                                                        }
                                                    }}
                                                    aria-label={`Robar carta del mazo (${vista.cartasRestantesMazo} restantes)`}
                                                    className={`deck-3d-stack ${esMiTurno && !accionEnCurso ? 'is-clickable' : ''}`}
                                                >
                                                    {Array.from({ length: numCapasMazo }).map((_, idx) => (
                                                        <div
                                                            key={`capa-${idx}`}
                                                            className="deck-3d-layer"
                                                            style={{ '--layer-idx': idx }}
                                                        >
                                                            {idx === numCapasMazo - 1 && (
                                                                <div className="deck-3d-top-face">
                                                                    <span className="deck-3d-emblem">ME</span>
                                                                    <strong className="deck-count">{vista.cartasRestantesMazo}</strong>
                                                                    <small>cartas</small>
                                                                </div>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>

                                                <span className="risk-pill">
                                                    💣 Riesgo de bomba: <strong>{vista.riesgoBombaPorcentaje}%</strong>
                                                </span>
                                            </div>

                                            <div className="discard-panel">
                                                <span className="deck-label">DESCARTES ({vista.descartes.length})</span>
                                                {vista.ultimaCartaDescartada ? (
                                                    <div className="discard-3d-pile">
                                                        {vista.descartes.length > 2 && <div className="discard-under-card discard-under-card-2" aria-hidden="true" />}
                                                        {vista.descartes.length > 1 && <div className="discard-under-card" aria-hidden="true" />}
                                                        <div
                                                            key={`descarte-${vista.descartes.length}-${vista.ultimaCartaDescartada}`}
                                                            className="discard-top-card"
                                                        >
                                                            <MichiCard tipo={vista.ultimaCartaDescartada} compacta disabled />
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="empty-discard">Pila vacía</div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="table-action-bar">
                                    <button
                                        type="button"
                                        disabled={!esMiTurno || accionEnCurso}
                                        onClick={handleRobar}
                                        className="btn-primary table-draw-btn"
                                    >
                                        {accionEnCurso ? 'Procesando...' : esMiTurno ? '🃏 Robar carta y terminar turno' : '⏳ Esperando turno del rival...'}
                                    </button>
                                </div>
                            </section>

                            {/* Mano en abanico interactivo */}
                            <section className="hand-section">
                                <div className="hand-header-row">
                                    <h3>Tu mano ({totalMano} {totalMano === 1 ? 'carta' : 'cartas'})</h3>
                                    <span className="hand-hint">
                                        {esMiTurno
                                            ? 'Clic en una carta para jugarla · Pulsa ↻ o clic derecho para girarla.'
                                            : 'Pulsa ↻ o clic derecho en cualquier carta para consultar su descripción.'}
                                    </span>
                                </div>

                                {totalMano === 0 ? (
                                    <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>No tienes cartas en la mano.</p>
                                ) : (
                                    <div
                                        className="hand-fan-container"
                                        style={{
                                            '--fan-overlap': totalMano >= 9
                                                ? '-46px'
                                                : totalMano === 8
                                                    ? '-36px'
                                                    : totalMano === 7
                                                        ? '-28px'
                                                        : totalMano === 6
                                                            ? '-20px'
                                                            : '-8px'
                                        }}
                                    >
                                        {vista.miMano.map((tipo, idx) => {
                                            const esGato = TIPOS_GATO.includes(tipo);
                                            const copias = conteoCartas[tipo] || 0;
                                            const esJugable = esMiTurno
                                                && !accionEnCurso
                                                && tipo !== 'DEFUSE'
                                                && tipo !== 'BOMB'
                                                && tipo !== 'NOPE'
                                                && (!esGato || copias >= 2);

                                            const badge = tipo === 'DEFUSE'
                                                ? 'Automática'
                                                : tipo === 'NOPE'
                                                    ? 'Reacción'
                                                    : esGato && copias >= 3
                                                        ? 'Trío 3x'
                                                        : esGato && copias === 2
                                                            ? 'Pareja 2x'
                                                            : null;

                                            const maxSpan = Math.min(34, totalMano * 4.8);
                                            const step = totalMano > 1 ? maxSpan / (totalMano - 1) : 0;
                                            const angle = totalMano > 1 ? -maxSpan / 2 + idx * step : 0;
                                            const medio = (totalMano - 1) / 2;
                                            const offsetY = Math.round(Math.pow(Math.abs(idx - medio), 1.65) * 4.2);

                                            return (
                                                <div
                                                    key={`${tipo}-${idx}`}
                                                    className="hand-fan-slot"
                                                    style={{
                                                        '--fan-angle': `${angle.toFixed(2)}deg`,
                                                        '--fan-y': `${offsetY}px`,
                                                        '--fan-index': idx
                                                    }}
                                                >
                                                    <MichiCard
                                                        tipo={tipo}
                                                        disabled={!esJugable}
                                                        badge={badge}
                                                        onClick={esJugable ? () => handlePulsarCarta(tipo) : undefined}
                                                    />
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </section>
                        </div>

                        {/* Registro lateral de acciones */}
                        <aside className="action-log">
                            <h3>Historial de jugadas</h3>
                            <ul>
                                {[...vista.historialAcciones].reverse().map((entrada, i) => (
                                    <li key={`log-${i}`}>{entrada}</li>
                                ))}
                            </ul>
                        </aside>
                    </div>
                )}
            </main>

            {/* Modal 1: Reinserción secreta del Michi Explosivo (DEFUSE) */}
            {estoyDesactivando && (
                <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Esconder Michi Explosivo">
                    <div className="modal-card modal-card-defuse">
                        <div className="modal-header">
                            <div>
                                <span className="deck-label" style={{ color: '#6ee7b7' }}>PUNTERO LÁSER ACTIVADO</span>
                                <h3>🔫 ¡Desactivaste el Michi Explosivo!</h3>
                            </div>
                        </div>

                        <div className="modal-intro-row">
                            <MichiCard tipo="BOMB" compacta disabled />
                            <div style={{ flex: 1 }}>
                                <p className="modal-subtitle">
                                    Elige en secreto dónde volver a esconder el <strong>Michi Explosivo</strong> dentro del mazo ({maxIndiceMazo} {maxIndiceMazo === 1 ? 'carta actual' : 'cartas actuales'}).
                                </p>
                                <p className="modal-hint">
                                    Índice <strong>0</strong> = próxima carta en robarse · Índice <strong>{maxIndiceMazo}</strong> = al fondo del mazo.
                                </p>
                            </div>
                        </div>

                        <div className="defuse-slider-box">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                <span style={{ fontSize: '0.85rem', color: '#cbd5e1' }}>Posición elegida en el mazo:</span>
                                <span className="status-badge status-active">
                                    Índice #{posicionBombaSegura} / {maxIndiceMazo}
                                </span>
                            </div>
                            <input
                                type="range"
                                min={0}
                                max={maxIndiceMazo}
                                value={posicionBombaSegura}
                                onChange={(e) => setPosicionBomba(Number(e.target.value))}
                                className="range-slider"
                                disabled={accionEnCurso}
                            />
                            <div className="defuse-controls" style={{ marginTop: '0.75rem' }}>
                                <button
                                    type="button"
                                    disabled={accionEnCurso}
                                    onClick={() => setPosicionBomba(0)}
                                    className="btn-action btn-role"
                                >
                                    Arriba (0)
                                </button>
                                <button
                                    type="button"
                                    disabled={accionEnCurso}
                                    onClick={() => setPosicionBomba(Math.floor(maxIndiceMazo / 2))}
                                    className="btn-action btn-role"
                                >
                                    Mitad ({Math.floor(maxIndiceMazo / 2)})
                                </button>
                                <button
                                    type="button"
                                    disabled={accionEnCurso}
                                    onClick={() => setPosicionBomba(maxIndiceMazo)}
                                    className="btn-action btn-role"
                                >
                                    Fondo ({maxIndiceMazo})
                                </button>
                                <button
                                    type="button"
                                    disabled={accionEnCurso}
                                    onClick={() => setPosicionBomba(Math.floor(Math.random() * (maxIndiceMazo + 1)))}
                                    className="btn-action"
                                    style={{ background: 'rgba(168, 85, 247, 0.2)', color: '#e9d5ff' }}
                                >
                                    🎲 Aleatorio
                                </button>
                            </div>
                        </div>

                        <div className="modal-actions">
                            <button
                                type="button"
                                disabled={accionEnCurso}
                                onClick={() => handleReinsertarBomba(posicionBombaSegura)}
                                className="btn-primary"
                                style={{ width: 'auto', marginTop: 0 }}
                            >
                                {accionEnCurso ? 'Guardando...' : `Confirmar en posición #${posicionBombaSegura}`}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal 2: Visión Felina (SEE_FUTURE) */}
            {cartasFuturo.length > 0 && (
                <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Visión Felina" onClick={() => setCartasFuturo([])}>
                    <div className="modal-card modal-card-future" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <div>
                                <span className="deck-label" style={{ color: '#d8b4fe' }}>VISIÓN PRIVADA</span>
                                <h3>🔮 Visión Felina · Próximas {cartasFuturo.length} cartas</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCartasFuturo([])}
                                className="modal-close-btn"
                                aria-label="Cerrar visión del futuro"
                            >
                                ✕
                            </button>
                        </div>
                        <p className="modal-subtitle">
                            Orden exacto del mazo sin modificarlo: la carta <strong>#1</strong> será la siguiente en robarse.
                        </p>
                        <div className="modal-cards-row">
                            {cartasFuturo.map((tipo, i) => (
                                <MichiCard key={`futuro-modal-${i}-${tipo}`} tipo={tipo} disabled badge={`#${i + 1}`} />
                            ))}
                        </div>
                        <div className="modal-actions">
                            <button
                                type="button"
                                onClick={() => setCartasFuturo([])}
                                className="btn-primary"
                                style={{ width: 'auto', marginTop: 0 }}
                            >
                                Entendido, cerrar visión
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal 3: Selección de rival objetivo y Combo 2x / 3x */}
            {cartaPendienteObjetivo && (
                <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Seleccionar rival" onClick={() => setCartaPendienteObjetivo(null)}>
                    <div className="modal-card" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <div>
                                <span className="deck-label" style={{ color: '#f9a8d4' }}>ROBO DE CARTA</span>
                                <h3>🎯 Elige objetivo y tipo de jugada</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCartaPendienteObjetivo(null)}
                                className="modal-close-btn"
                                aria-label="Cancelar robo"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="modal-intro-row">
                            <MichiCard tipo={cartaPendienteObjetivo} compacta disabled />
                            <div style={{ flex: 1 }}>
                                <p className="modal-subtitle">
                                    Vas a jugar <strong>{INFO_CARTAS[cartaPendienteObjetivo]?.nombre}</strong>.
                                </p>
                                <p className="modal-hint">
                                    {TIPOS_GATO.includes(cartaPendienteObjetivo) && modoCombo === 3
                                        ? 'Trío (3x): pide exactamente la carta que buscas. Si el rival no la tiene, pierdes las 3.'
                                        : 'El rival perderá una carta aleatoria de su mano y pasará directamente a la tuya.'}
                                </p>
                            </div>
                        </div>

                        {TIPOS_GATO.includes(cartaPendienteObjetivo) && copiasCartaModal >= 3 && (
                            <div className="combo-selector-box">
                                <div className="combo-segmented" role="radiogroup" aria-label="Cantidad de cartas de Michi a jugar">
                                    <label className={`combo-segment ${modoCombo === 2 ? 'is-selected' : ''}`}>
                                        <input
                                            type="radio"
                                            name="modoCombo"
                                            value={2}
                                            checked={modoCombo === 2}
                                            onChange={() => setModoCombo(2)}
                                        />
                                        <span>Pareja (2x al azar)</span>
                                    </label>
                                    <label className={`combo-segment ${modoCombo === 3 ? 'is-selected' : ''}`}>
                                        <input
                                            type="radio"
                                            name="modoCombo"
                                            value={3}
                                            checked={modoCombo === 3}
                                            onChange={() => setModoCombo(3)}
                                        />
                                        <span>Trío (3x carta concreta)</span>
                                    </label>
                                </div>

                                {modoCombo === 3 && (
                                    <div className="combo-card-picker">
                                        <label htmlFor="select-carta-pedida">Carta concreta que pides al rival:</label>
                                        <select
                                            id="select-carta-pedida"
                                            value={cartaPedida}
                                            onChange={(e) => setCartaPedida(e.target.value)}
                                            className="form-input"
                                        >
                                            {CARTAS_PEDIBLES.map((tipoOpt) => (
                                                <option key={tipoOpt} value={tipoOpt}>
                                                    {INFO_CARTAS[tipoOpt]?.nombre} ({tipoOpt})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="target-grid">
                            {rivalesConCartas.map(r => (
                                <button
                                    key={r.userId}
                                    type="button"
                                    disabled={accionEnCurso}
                                    onClick={() => ejecutarJugarCarta(
                                        cartaPendienteObjetivo,
                                        r.userId,
                                        TIPOS_GATO.includes(cartaPendienteObjetivo)
                                            ? (modoCombo === 3 ? { cantidad: 3, cartaPedida } : { cantidad: 2 })
                                            : {}
                                    )}
                                    className="target-option-btn"
                                >
                                    <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>{r.username}</span>
                                    <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                                        🃏 {r.numCartas} {r.numCartas === 1 ? 'carta en mano' : 'cartas en mano'}
                                    </span>
                                </button>
                            ))}
                        </div>

                        <div className="modal-actions">
                            <button
                                type="button"
                                onClick={() => setCartaPendienteObjetivo(null)}
                                className="btn-action"
                                style={{ background: 'rgba(255,255,255,0.08)', color: '#e2e8f0', padding: '0.55rem 1rem' }}
                            >
                                Cancelar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal 4: Fin de partida y victoria */}
            {vista?.estado === 'FINISHED' && mostrarModalFinal && (
                <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Fin de la partida" onClick={() => setMostrarModalFinal(false)}>
                    <div className="modal-card modal-card-victory" onClick={(e) => e.stopPropagation()}>
                        <div className="victory-trophy">🏆</div>
                        <h3 style={{ textAlign: 'center', fontSize: '1.35rem', marginBottom: '0.4rem' }}>
                            {soyGanador ? '¡Has ganado la partida!' : `¡${vista.ganadorUsername} se lleva la victoria!`}
                        </h3>
                        <p className="modal-subtitle" style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
                            {soyGanador
                                ? 'Sobreviviste a todos los Michis Explosivos y sumaste +1 victoria al ranking.'
                                : 'Todos los demás jugadores han quedado eliminados. Tus estadísticas se han actualizado en el ranking.'}
                        </p>

                        <div className="modal-summary-strip">
                            <div>
                                <span className="deck-label">SALA</span>
                                <strong>#{codigoNorm}</strong>
                            </div>
                            <div>
                                <span className="deck-label">GANADOR</span>
                                <strong>{vista.ganadorUsername}</strong>
                            </div>
                            <div>
                                <span className="deck-label">JUGADORES</span>
                                <strong>{vista.jugadores?.length || 0}</strong>
                            </div>
                        </div>

                        <div className="modal-actions" style={{ justifyContent: 'center' }}>
                            <button
                                type="button"
                                onClick={() => setMostrarModalFinal(false)}
                                className="btn-action"
                                style={{ background: 'rgba(255,255,255,0.08)', color: '#e2e8f0', padding: '0.6rem 1.1rem' }}
                            >
                                Ver tablero final
                            </button>
                            <button
                                type="button"
                                onClick={() => navigate('/dashboard')}
                                className="btn-primary"
                                style={{ width: 'auto', marginTop: 0 }}
                            >
                                Volver al Lobby y Ranking
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal 5: Reglas y galería de cartas interactiva */}
            {mostrarModalReglas && (
                <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Reglas y Catálogo de Cartas" onClick={() => setMostrarModalReglas(false)}>
                    <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <div>
                                <span className="deck-label" style={{ color: '#a5b4fc' }}>GUÍA RÁPIDA</span>
                                <h3>📖 Reglas y Catálogo 3D de Cartas</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setMostrarModalReglas(false)}
                                className="modal-close-btn"
                                aria-label="Cerrar guía de reglas"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="rules-summary-box">
                            <p>
                                <strong>1. Tu turno:</strong> Juega cartas de acción, combos de <strong>2x</strong> Michis (robo aleatorio) o <strong>3x</strong> Michis (pide una carta concreta). Pulsa <em>↻</em> sobre cualquier carta para girarla y leer sus reglas al reverso.
                            </p>
                            <p>
                                <strong>2. Ventana ¡Alto ahí! (5 s):</strong> Tras cada acción se abre una ventana de 5 segundos para frenarla con <strong>¡Alto ahí!</strong> o reactivarla con un contra-Stop (<strong>¡Yup!</strong>).
                            </p>
                            <p>
                                <strong>3. Robar y ganar:</strong> Roba una carta para cerrar tu turno (salvo Salto, Giro o Emboscada). Si robas un <strong>Michi Explosivo</strong> sin Puntero Láser, explotas. El último en pie gana.
                            </p>
                        </div>

                        <div className="rules-cards-grid">
                            {Object.keys(INFO_CARTAS).map((tipo) => (
                                <MichiCard key={`regla-${tipo}`} tipo={tipo} disabled />
                            ))}
                        </div>

                        <div className="modal-actions">
                            <button
                                type="button"
                                onClick={() => setMostrarModalReglas(false)}
                                className="btn-primary"
                                style={{ width: 'auto', marginTop: 0 }}
                            >
                                Cerrar guía
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal 6: Confirmación de abandono limpio */}
            {mostrarModalAbandonar && (
                <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Confirmar abandono" onClick={() => setMostrarModalAbandonar(false)}>
                    <div className="modal-card" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <div>
                                <span className="deck-label" style={{ color: '#fda4af' }}>SALIDA DE LA MESA</span>
                                <h3>🚪 ¿Abandonar la partida?</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setMostrarModalAbandonar(false)}
                                className="modal-close-btn"
                                aria-label="Cancelar abandono"
                            >
                                ✕
                            </button>
                        </div>

                        <p className="modal-subtitle">
                            Si abandonas ahora quedarás eliminado automáticamente de la sala <strong>#{codigoNorm}</strong>. El servidor ajustará las bombas restantes sin alterar el orden superior del mazo.
                        </p>

                        <div className="modal-actions">
                            <button
                                type="button"
                                disabled={accionEnCurso}
                                onClick={() => setMostrarModalAbandonar(false)}
                                className="btn-action"
                                style={{ background: 'rgba(255,255,255,0.08)', color: '#e2e8f0', padding: '0.55rem 1rem' }}
                            >
                                Seguir jugando
                            </button>
                            <button
                                type="button"
                                disabled={accionEnCurso}
                                onClick={handleConfirmarAbandono}
                                className="btn-action"
                                style={{ background: '#e11d48', color: '#ffffff', padding: '0.55rem 1.05rem', fontWeight: 700 }}
                            >
                                {accionEnCurso ? 'Saliendo...' : 'Sí, abandonar partida'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
