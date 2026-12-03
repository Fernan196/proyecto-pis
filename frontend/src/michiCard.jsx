import React, { useState, useEffect } from 'react';
import { playSoundEffect } from './services/soundEffects';

export const INFO_CARTAS = {
    BOMB: {
        nombre: 'Michi Explosivo',
        categoria: 'PELIGRO',
        efectoCorto: 'Explota al robar',
        descripcion: 'Si la robas del mazo quedas eliminado al instante, salvo que gastes un Puntero Láser.',
        reglaCorta: 'Nunca se juega desde la mano ni se cancela con ¡Alto ahí!.',
        cancelable: false,
        color: '#ef4444'
    },
    DEFUSE: {
        nombre: 'Puntero Láser',
        categoria: 'DEFENSA',
        efectoCorto: 'Salva y esconde',
        descripcion: 'Se activa automáticamente al robar un Michi Explosivo y te deja reinsertarlo en el índice secreto del mazo que elijas.',
        reglaCorta: 'Automática de defensa; tampoco se cancela con ¡Alto ahí!.',
        cancelable: false,
        color: '#10b981'
    },
    SKIP: {
        nombre: 'Salto Gatuno',
        categoria: 'ACCIÓN',
        efectoCorto: 'Salta -1 robo',
        descripcion: 'Finaliza uno de tus turnos pendientes sin tener que robar carta del mazo.',
        reglaCorta: 'Si acumulaste turnos por Emboscada Felina, solo descuenta 1 turno.',
        cancelable: true,
        color: '#38bdf8'
    },
    REVERSE: {
        nombre: 'Giro Gatuno',
        categoria: 'ACCIÓN',
        efectoCorto: 'Invierte y salta',
        descripcion: 'Invierte el sentido de rotación entre jugadores y consume 1 turno actual sin robar del mazo.',
        reglaCorta: 'En 2 jugadores funciona como salto sin robar; si hay ataque solo consume 1 turno.',
        cancelable: true,
        color: '#06b6d4'
    },
    ATTACK: {
        nombre: 'Emboscada Felina',
        categoria: 'ACCIÓN',
        efectoCorto: 'Acumula +2 turnos',
        descripcion: 'Termina tu turno sin robar y obliga al siguiente jugador vivo a encadenar 2 turnos seguidos (acumulable +2).',
        reglaCorta: 'Si ya te atacaron, al jugar Emboscada sumas 2 turnos sobre los que te quedaban.',
        cancelable: true,
        color: '#f97316'
    },
    SEE_FUTURE: {
        nombre: 'Visión Felina',
        categoria: 'ACCIÓN',
        efectoCorto: 'Espía top 3 mazo',
        descripcion: 'Te muestra en privado el orden exacto de las 3 primeras cartas del mazo sin alterarlo.',
        reglaCorta: 'Solo tú ves las cartas cuando vence la ventana de reacción.',
        cancelable: true,
        color: '#a855f7'
    },
    SHUFFLE: {
        nombre: 'Terremoto en el Arenero',
        categoria: 'ACCIÓN',
        efectoCorto: 'Baraja el mazo',
        descripcion: 'Baraja aleatoriamente todo el mazo de robo restante.',
        reglaCorta: 'Ideal tras ver una bomba arriba con Visión Felina o tras una desactivación rival.',
        cancelable: true,
        color: '#eab308'
    },
    FAVOR: {
        nombre: 'Soborno de Atún',
        categoria: 'ACCIÓN',
        efectoCorto: 'Roba 1 al rival',
        descripcion: 'Elige a cualquier rival vivo con cartas y róbale 1 carta aleatoria para tu mano.',
        reglaCorta: 'Puede cancelarse durante los 5 s de reacción.',
        cancelable: true,
        color: '#ec4899'
    },
    NOPE: {
        nombre: '¡Alto ahí!',
        categoria: 'REACCIÓN',
        efectoCorto: 'Para o ¡Yup!',
        descripcion: 'Juégala fuera de turno en los 5 s de reacción para cancelar una carta rival o reactivarla como contra-Stop (¡Yup!).',
        reglaCorta: 'Impar cancela la jugada; par la reactiva. Reinicia la cuenta atrás a 5 s.',
        cancelable: true,
        color: '#f43f5e'
    },
    CAT_1: {
        nombre: 'Michi Cósmico',
        categoria: 'COMBO MICHI',
        efectoCorto: '2x azar · 3x carta',
        descripcion: 'Juega 2 iguales para robar 1 carta aleatoria o 3 iguales para exigir una carta concreta (salvo Michi Explosivo).',
        reglaCorta: 'Si juegas trío y el rival no tiene la carta pedida, pierdes las 3 cartas.',
        cancelable: true,
        color: '#818cf8'
    },
    CAT_2: {
        nombre: 'Michi Ninja',
        categoria: 'COMBO MICHI',
        efectoCorto: '2x azar · 3x carta',
        descripcion: 'Juega 2 iguales para robar 1 carta aleatoria o 3 iguales para exigir una carta concreta (salvo Michi Explosivo).',
        reglaCorta: 'Si juegas trío y el rival no tiene la carta pedida, pierdes las 3 cartas.',
        cancelable: true,
        color: '#94a3b8'
    },
    CAT_3: {
        nombre: 'Michi Pirata',
        categoria: 'COMBO MICHI',
        efectoCorto: '2x azar · 3x carta',
        descripcion: 'Juega 2 iguales para robar 1 carta aleatoria o 3 iguales para exigir una carta concreta (salvo Michi Explosivo).',
        reglaCorta: 'Si juegas trío y el rival no tiene la carta pedida, pierdes las 3 cartas.',
        cancelable: true,
        color: '#f59e0b'
    },
    CAT_4: {
        nombre: 'Michi Zombie',
        categoria: 'COMBO MICHI',
        efectoCorto: '2x azar · 3x carta',
        descripcion: 'Juega 2 iguales para robar 1 carta aleatoria o 3 iguales para exigir una carta concreta (salvo Michi Explosivo).',
        reglaCorta: 'Si juegas trío y el rival no tiene la carta pedida, pierdes las 3 cartas.',
        cancelable: true,
        color: '#84cc16'
    }
};

function IlustracionCarta({ tipo, color }) {
    switch (tipo) {
        case 'BOMB':
            return (
                <svg viewBox="0 0 80 80" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="36" cy="48" r="20" fill={`${color}26`} />
                    <path d="M24 32 L19 21 L30 28" fill={`${color}30`} />
                    <path d="M48 32 L53 21 L42 28" fill={`${color}30`} />
                    <circle cx="29" cy="46" r="2.6" fill="#fef2f2" stroke="none" />
                    <circle cx="43" cy="46" r="2.6" fill="#fef2f2" stroke="none" />
                    <circle cx="29" cy="46" r="1.2" fill={color} stroke="none" />
                    <circle cx="43" cy="46" r="1.2" fill={color} stroke="none" />
                    <path d="M31 54 Q36 58 41 54" />
                    <path d="M51 31 C58 22 61 20 64 13" stroke="#fbbf24" strokeWidth="2.8" />
                    <g className="svg-anim-spark">
                        <circle cx="65" cy="12" r="4.5" fill="#fde047" stroke="none" />
                        <path d="M65 5 V19 M58 12 H72 M60 7 L70 17 M70 7 L60 17" stroke="#f97316" strokeWidth="2" />
                    </g>
                </svg>
            );
        case 'DEFUSE':
            return (
                <svg viewBox="0 0 80 80" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="11" y="45" width="28" height="12" rx="5" transform="rotate(-24 11 45)" fill={`${color}28`} />
                    <circle cx="20" cy="46" r="2.2" fill="#a7f3d0" stroke="none" />
                    <line x1="38" y1="39" x2="60" y2="27" className="svg-anim-laser" stroke="#34d399" strokeWidth="2.6" strokeDasharray="5 4" />
                    <g className="svg-anim-pulse">
                        <circle cx="63" cy="25" r="11" strokeOpacity="0.4" />
                        <circle cx="63" cy="25" r="5.5" fill={color} />
                        <path d="M57 18 L63 14 L69 18" stroke="#a7f3d0" strokeWidth="2" />
                    </g>
                </svg>
            );
        case 'SKIP':
            return (
                <svg viewBox="0 0 80 80" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 56 C24 30 50 30 62 50" fill={`${color}18`} />
                    <polyline points="54 47 63 51 66 42" />
                    <g className="svg-anim-hop">
                        <circle cx="38" cy="28" r="10" fill={`${color}2a`} />
                        <path d="M31 21 L29 14 L36 18 M45 21 L47 14 L40 18" />
                        <circle cx="35" cy="28" r="1.5" fill={color} stroke="none" />
                        <circle cx="41" cy="28" r="1.5" fill={color} stroke="none" />
                        <path d="M36 32 Q38 34 40 32" />
                    </g>
                </svg>
            );
        case 'REVERSE':
            return (
                <svg viewBox="0 0 80 80" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                    <g className="svg-anim-spin">
                        <path d="M20 30 A22 22 0 0 1 60 28" fill={`${color}18`} />
                        <polyline points="52 29 61 30 60 20" />
                        <path d="M60 50 A22 22 0 0 1 20 52" fill={`${color}18`} />
                        <polyline points="28 51 19 50 20 60" />
                    </g>
                    <circle cx="40" cy="40" r="9" fill={`${color}28`} />
                    <path d="M35 33 L33 27 L39 31 M45 33 L47 27 L41 31" />
                </svg>
            );
        case 'ATTACK':
            return (
                <svg viewBox="0 0 80 80" fill="none" stroke={color} strokeWidth="3.2" strokeLinecap="round">
                    <g className="svg-anim-slash">
                        <path d="M16 20 C32 32 42 46 54 62" />
                        <path d="M30 14 C46 26 56 40 66 56" />
                        <path d="M10 34 C24 44 32 54 40 66" />
                    </g>
                    <rect x="48" y="13" width="22" height="16" rx="5" fill={`${color}2c`} stroke={color} strokeWidth="2" />
                    <text x="59" y="25" textAnchor="middle" fill="#fed7aa" fontSize="11" fontWeight="900" stroke="none">+2</text>
                </svg>
            );
        case 'SEE_FUTURE':
            return (
                <svg viewBox="0 0 80 80" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 40 C20 22 60 22 71 40 C60 58 20 58 9 40 Z" fill={`${color}24`} />
                    <g className="svg-anim-scan">
                        <circle cx="40" cy="40" r="11" fill={`${color}28`} />
                        <ellipse cx="40" cy="40" rx="3.5" ry="9" fill="#e9d5ff" stroke="none" />
                    </g>
                    <path d="M40 13 V18 M20 18 L24 23 M60 18 L56 23" stroke="#d8b4fe" />
                </svg>
            );
        case 'SHUFFLE':
            return (
                <svg viewBox="0 0 80 80" fill="none" stroke={color} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                    <g className="svg-anim-shuffle">
                        <path d="M14 27 H29 L51 53 H66" />
                        <path d="M14 53 H29 L51 27 H66" />
                        <polyline points="60 21 66 27 60 33" />
                        <polyline points="60 47 66 53 60 59" />
                    </g>
                </svg>
            );
        case 'FAVOR':
            return (
                <svg viewBox="0 0 80 80" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <g className="svg-anim-tilt">
                        <ellipse cx="40" cy="30" rx="22" ry="8" fill={`${color}28`} />
                        <path d="M18 30 V52 C18 58 62 58 62 52 V30" fill={`${color}18`} />
                        <path d="M29 43 H46 L53 38 V48 L46 43 M34 39 V47 M39 39 V47" stroke="#fbcfe8" />
                    </g>
                </svg>
            );
        case 'NOPE':
            return (
                <svg viewBox="0 0 80 80" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                    <g className="svg-anim-pulse">
                        <polygon points="28,12 52,12 68,28 68,52 52,68 28,68 12,52 12,28" fill={`${color}2a`} />
                        <path d="M28 48 V29 M35 45 V23 M43 45 V25 M51 47 V30" stroke="#ffe4e6" strokeWidth="2.6" />
                        <path d="M28 48 C28 56 51 56 51 47" stroke="#ffe4e6" strokeWidth="2.6" />
                    </g>
                </svg>
            );
        case 'CAT_1':
            return (
                <svg viewBox="0 0 80 80" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="40" cy="42" r="24" strokeOpacity="0.45" />
                    <circle cx="40" cy="43" r="14" fill={`${color}26`} />
                    <path d="M30 33 L27 23 L36 29 M50 33 L53 23 L44 29" />
                    <circle cx="35" cy="43" r="2" fill="#e0e7ff" stroke="none" />
                    <circle cx="45" cy="43" r="2" fill="#e0e7ff" stroke="none" />
                    <path d="M37 49 Q40 52 43 49" />
                    <g className="svg-anim-twinkle">
                        <circle cx="15" cy="17" r="2.2" fill="#fde047" stroke="none" />
                        <circle cx="64" cy="20" r="2.5" fill="#fde047" stroke="none" />
                        <circle cx="63" cy="61" r="1.8" fill="#a5b4fc" stroke="none" />
                    </g>
                </svg>
            );
        case 'CAT_2':
            return (
                <svg viewBox="0 0 80 80" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="40" cy="44" r="16" fill={`${color}26`} />
                    <path d="M29 31 L25 21 L35 27 M51 31 L55 21 L45 27" />
                    <rect x="24" y="36" width="32" height="6" rx="3" fill="#ef4444" stroke="none" />
                    <path d="M56 38 L66 34 M56 40 L65 44" stroke="#ef4444" strokeWidth="2" />
                    <line x1="32" y1="46" x2="37" y2="45" />
                    <line x1="48" y1="46" x2="43" y2="45" />
                </svg>
            );
        case 'CAT_3':
            return (
                <svg viewBox="0 0 80 80" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="40" cy="44" r="16" fill={`${color}26`} />
                    <path d="M29 31 L25 21 L35 27 M51 31 L55 21 L45 27" />
                    <line x1="25" y1="40" x2="55" y2="40" />
                    <circle cx="33" cy="42" r="4.5" fill="#0f172a" />
                    <circle cx="47" cy="42" r="2" fill={color} stroke="none" />
                    <path d="M35 51 Q40 55 45 51" />
                </svg>
            );
        default:
            return (
                <svg viewBox="0 0 80 80" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="40" cy="44" r="16" fill={`${color}26`} />
                    <path d="M29 31 L25 21 L35 27 M51 31 L55 21 L45 27" />
                    <path d="M31 39 L36 44 M36 39 L31 44 M44 39 L49 44 M49 39 L44 44" />
                    <path d="M32 51 H48 M37 51 V55 M43 51 V55" />
                </svg>
            );
    }
}

function IconoEfectoCarta({ tipo, color }) {
    switch (tipo) {
        case 'BOMB':
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round">
                    <path d="M6 6 L18 18 M18 6 L6 18" />
                </svg>
            );
        case 'DEFUSE':
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3 L19 6 V12 C19 16.5 16 19.5 12 21 C8 19.5 5 16.5 5 12 V6 Z" />
                    <polyline points="9 12 11.5 14.5 15.5 9.5" />
                </svg>
            );
        case 'SKIP':
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 16 C7 8 15 8 18 15" />
                    <polyline points="14 15 19 16 20 11" />
                </svg>
            );
        case 'REVERSE':
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="7 7 4 10 7 13" />
                    <path d="M4 10 H15 A4 4 0 0 1 19 14" />
                    <polyline points="17 17 20 14 17 11" />
                </svg>
            );
        case 'ATTACK':
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="5 7 10 12 5 17" />
                    <polyline points="12 7 17 12 12 17" />
                </svg>
            );
        case 'SEE_FUTURE':
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 12 C5 7 19 7 22 12 C19 17 5 17 2 12 Z" />
                    <circle cx="12" cy="12" r="2.2" fill={color} stroke="none" />
                </svg>
            );
        case 'SHUFFLE':
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 8 H9 L15 16 H20 M4 16 H9 L15 8 H20" />
                    <polyline points="17 5 20 8 17 11" />
                </svg>
            );
        case 'FAVOR':
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="6" y="6" width="12" height="12" rx="2" />
                    <path d="M16 12 H9 M12 9 L9 12 L12 15" />
                </svg>
            );
        case 'NOPE':
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="8" />
                    <line x1="7.5" y1="7.5" x2="16.5" y2="16.5" />
                </svg>
            );
        default:
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="4" y="6" width="8" height="12" rx="1.5" />
                    <rect x="12" y="6" width="8" height="12" rx="1.5" />
                </svg>
            );
    }
}

export default function MichiCard({
    tipo,
    onClick,
    disabled = false,
    badge = null,
    compacta = false,
    volteable = true,
    className = '',
    style = undefined
}) {
    const [volteada, setVolteada] = useState(false);

    useEffect(() => {
        setVolteada(false);
    }, [tipo]);

    const info = INFO_CARTAS[tipo] || {
        nombre: tipo || 'Carta',
        categoria: 'CARTA',
        efectoCorto: 'Carta táctica',
        descripcion: 'Carta de Michis Explosivos.',
        reglaCorta: '',
        cancelable: true,
        color: '#818cf8'
    };

    const jugable = Boolean(onClick) && !disabled;

    const alternarVolteo = (e) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.currentTarget?.blur === 'function') {
                e.currentTarget.blur();
            }
        }
        if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
        }
        if (!volteable) return;
        playSoundEffect('flip');
        setVolteada(prev => !prev);
    };

    const handleFrontClick = () => {
        if (volteada) {
            alternarVolteo();
            return;
        }
        if (jugable) {
            onClick();
        } else if (volteable) {
            alternarVolteo();
        }
    };

    const handleFrontKeyDown = (e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleFrontClick();
        }
    };

    const frontInteractive = jugable || volteable;

    return (
        <div
            className={`michi-card-scene ${compacta ? 'michi-card-compact' : ''} ${volteada ? 'is-flipped' : ''} ${className}`.trim()}
            style={{
                '--card-accent': info.color,
                ...style
            }}
        >
            <div className={`michi-card-inner ${volteada ? 'is-flipped' : ''}`}>
                <div
                    role={frontInteractive ? 'button' : undefined}
                    tabIndex={frontInteractive ? 0 : undefined}
                    aria-label={jugable ? `Jugar ${info.nombre}: ${info.efectoCorto}` : info.nombre}
                    onClick={frontInteractive ? handleFrontClick : undefined}
                    onKeyDown={frontInteractive ? handleFrontKeyDown : undefined}
                    onContextMenu={volteable ? alternarVolteo : undefined}
                    className={`michi-card michi-card-face michi-card-front ${!jugable ? 'michi-card-disabled' : ''} ${volteable && !jugable ? 'michi-card-inspectable' : ''}`}
                    style={{ borderColor: `${info.color}70` }}
                >
                    <div className="michi-card-top">
                        <span className="michi-card-tag" style={{ color: info.color, background: `${info.color}22` }}>
                            {info.categoria}
                        </span>
                        <div className="michi-card-top-right">
                            {badge && <span className="michi-card-badge">{badge}</span>}
                            {volteable && (
                                <button
                                    type="button"
                                    onClick={alternarVolteo}
                                    className="michi-flip-btn"
                                    aria-label={`Ver descripción completa de ${info.nombre}`}
                                    title="Dar la vuelta para ver descripción"
                                >
                                    ↻
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="michi-card-art">
                        <IlustracionCarta tipo={tipo} color={info.color} />
                    </div>

                    <div className="michi-card-body">
                        <h4 className="michi-card-title">{info.nombre}</h4>
                        <div className="michi-effect-pill">
                            <span className="michi-effect-icon" aria-hidden="true">
                                <IconoEfectoCarta tipo={tipo} color={info.color} />
                            </span>
                            <span>{info.efectoCorto}</span>
                        </div>
                    </div>
                </div>

                {volteable && (
                    <div
                        role="button"
                        tabIndex={volteada ? 0 : -1}
                        aria-label={`Volver a la cara delantera de ${info.nombre}`}
                        onClick={alternarVolteo}
                        onContextMenu={alternarVolteo}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                alternarVolteo(e);
                            }
                        }}
                        className="michi-card michi-card-face michi-card-back"
                        style={{ borderColor: `${info.color}85` }}
                    >
                        <div className="michi-card-top">
                            <h4 className="michi-card-title" style={{ marginBottom: 0 }}>{info.nombre}</h4>
                            <span className="michi-flip-btn michi-flip-btn-static" aria-hidden="true">↩</span>
                        </div>

                        <div className="michi-card-back-body">
                            <p className="michi-card-back-desc">{info.descripcion}</p>
                            {!compacta && info.reglaCorta && (
                                <p className="michi-card-back-tip">{info.reglaCorta}</p>
                            )}
                        </div>

                        <div className="michi-card-back-foot">
                            <span style={{ color: info.cancelable ? '#fda4af' : '#6ee7b7' }}>
                                {info.cancelable ? '✋ Cancelable (5 s)' : '🛡 No cancelable'}
                            </span>
                            <span style={{ color: '#94a3b8' }}>↩ Girar</span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
