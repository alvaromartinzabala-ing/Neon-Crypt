import { AchievementId } from './achievements';
import { MetaPerkId, MonsterSkinId, PlayerSkinId } from './cosmetics';
import { KeyAction, Language } from './settings';
import { IssueCategory } from './issueReport';
import { BossId, EliteModifier, EnemyKind, FloorNumber, OffhandRelicId, RoomType, SynergyId, UpgradeId, WeaponId } from './types';

export interface I18nStrings {
  title: {
    play: string;
    resume: string;
    settings: string;
    armory: string;
    bestiary: string;
    achievements: string;
    shop: string;
    loreLine: string;
    quit: string;
    reportIssue: string;
    githubRepo: string;
    studioSignature: string;
    bestFloor: string;
    bestRoomsCleared: string;
    completed: string;
    enemiesDefeated: string;
    victories: string;
    noRecord: string;
    langToggle: string;
    devStartFloor: string;
    installApp: string;
    betaBadge: string;
    betaNotice: string;
  };
  mobile: {
    rotateTitle: string;
    rotateSubtitle: string;
    dash: string;
    reload: string;
    activeReload: string;
    autoBadge: string;
    interact: string;
    pause: string;
    movePadAria: string;
    aimPadAria: string;
  };
  updater: {
    sectionTitle: string;
    currentVersionLabel: string;
    checkButton: string;
    retryButton: string;
    checking: string;
    checkingShort: string;
    upToDate: string;
    downloadingFmt: string;
    availableFmt: string;
    updateButtonFmt: string;
    restartButton: string;
    readyNote: string;
    unavailableDev: string;
    unavailableNotAppImage: string;
    unavailableUnsupported: string;
    errorFallback: string;
    confirmRunWarning: string;
    confirmRestart: string;
    cancelConfirm: string;
  };
  reportModal: {
    title: string;
    subtitle: string;
    categoryLabel: string;
    categories: Record<IssueCategory, string>;
    summaryLabel: string;
    summaryPlaceholder: string;
    stepsLabel: string;
    stepsPlaceholder: string;
    envLabel: string;
    openGithub: string;
    cancel: string;
    missingSummary: string;
  };
  floors: Record<FloorNumber, { name: string; banner: string; subtitle: string }>;
  achievements: {
    title: string;
    unlocked: string;
    locked: string;
    close: string;
    items: Record<AchievementId, { name: string; desc: string }>;
  };
  armory: {
    title: string;
    relicsTab: string;
    relicModeActive: string;
    relicModeAuto: string;
    relicCostLabel: string;
    enemiesTab: string;
    controlsTab: string;
    synergiesSection: string;
    synergyTag: string;
    tier2UpgradesSection: string;
    close: string;
    infinite: string;
    mag: string;
    reserve: string;
    dmg: string;
    hpLabel: string;
    floorLabel: string;
    bossTag: string;
    scalesFloor2Note: string;
    scalesFloor3Note: string;
    scalesFloor4Note: string;
    scalesFloor1Note: string;
    ecoSplitFmt: string;
    arrowsLabel: string;
    shiftLabel: string;
    controls: Array<{ action: string; keys: string }>;
    enemies: Record<EnemyKind, { name: string; role: string }>;
    bosses: Record<BossId, { name: string; subtitle: string; role: string }>;
  };
  settings: {
    title: string;
    language: string;
    langEs: string;
    langEn: string;
    audioSection: string;
    masterVolume: string;
    sfxVolume: string;
    uiVolume: string;
    musicVolume: string;
    muteAll: string;
    tabs: {
      audio: string;
      display: string;
      gameplay: string;
      minimap: string;
      controls: string;
      updates: string;
    };
    on: string;
    off: string;
    displaySection: string;
    resolution: string;
    resolutionAuto: string;
    fullscreen: string;
    brightness: string;
    performanceSection: string;
    showFps: string;
    showFpsHint: string;
    fpsLimit: string;
    fpsUnlimited: string;
    particleIntensity: string;
    visualQuality: string;
    qualityHigh: string;
    qualityMedium: string;
    qualityLow: string;
    qualityHint: string;
    retroEffects: string;
    retroEffectsHint: string;
    particlesOff: string;
    particlesLow: string;
    particlesMedium: string;
    particlesHigh: string;
    controlsSection: string;
    controlsHint: string;
    pressKeyHint: string;
    reservedKeyError: string;
    swappedNoticeFmt: string;
    resetControls: string;
    keyActions: Record<KeyAction, string>;
    gameFeelSection: string;
    screenShake: string;
    shake100: string;
    shake50: string;
    shake0: string;
    damageNumbers: string;
    autoReload: string;
    reticleSection: string;
    reticleShape: string;
    shapeCrosshair: string;
    shapeRing: string;
    shapeDot: string;
    reticleColor: string;
    colorCyan: string;
    colorGreen: string;
    colorAmber: string;
    colorWhite: string;
    livePreview: string;
    resetDefaults: string;
    minimapSection: string;
    minimapSize: string;
    minimapSmall: string;
    minimapMedium: string;
    minimapLarge: string;
    minimapOpacity: string;
    minimapShowLegend: string;
    minimapShowShop: string;
    minimapShowTreasure: string;
    minimapShowFloorNumber: string;
    close: string;
  };
  pause: {
    title: string;
    resume: string;
    settings: string;
    restart: string;
    mainMenu: string;
  };
  upgrade: {
    title: string;
    subtitle: string;
    tier2Badge: string;
    commonBadge: string;
    rareBadge: string;
  };
  end: {
    victoryTitle: string;
    defeatTitle: string;
    victoryDesc: string;
    defeatDesc: string;
    enemies: string;
    rooms: string;
    time: string;
    upgrades: string;
    shards: string;
    newRun: string;
    menu: string;
  };
  hud: {
    hpLabel: string;
    shieldLabel: string;
    dash: string;
    dashReady: string;
    hostiles: string;
    clear: string;
    emptySlot: string;
    offhandLabel: string;
    autoBadge: string;
    aegisActiveLabel: string;
    reloading: string;
    reloadLocked: string;
    reloadHint: string;
    mute: string;
    unmute: string;
    pause: string;
    dmgNumbersToggle: string;
    minimapLabel: string;
    minimapLegendTreasure: string;
    minimapLegendShop: string;
    minimapLegendChallenge: string;
    minimapLegendBoss: string;
    fastTravelHint: string;
    bossName: string;
    bossPhase2: string;
    bossPhaseFmt: string;
    bossInvulnerable: string;
    floorPortalPrompt: string;
    fpsLabel: string;
    weaponInventoryLabel: string;
    empoweredShotsTitle: string;
    shardsLabel: string;
    activeUpgradesLabel: string;
    reloadLabel: string;
    floorShort: string;
    minimapSimple: string;
    minimapExpanded: string;
    minimapToggleHint: string;
  };
  bosses: Record<BossId, { name: string; subtitle: string }>;
  elites: Record<EliteModifier, string>;
  rooms: Record<RoomType, string>;
  weapons: Record<WeaponId, { name: string; shortRole: string }>;
  relics: Record<OffhandRelicId, { name: string; shortRole: string; description: string }>;
  upgrades: Record<UpgradeId, { name: string; shortLabel: string; description: string; effectText: string }>;
  synergies: Record<SynergyId, { name: string; combo: string; effect: string }>;
  feedback: {
    sectorGenerated: string;
    roomCleared: string;
    reward: string;
    bossWarden: string;
    bossPhase2: string;
    treasure: string;
    shop: string;
    stockUpdated: string;
    pulseCarbine: string;
    activeReload: string;
    reloadJam: string;
    shieldHit: string;
    blocked: string;
    maxHp: string;
    maxShield: string;
    missingShards: string;
    plusShield: string;
    needReload: string;
    healLabel: string;
    healSub: string;
    shieldLabel: string;
    shieldSub: string;
    rerollLabel: string;
    rerollSub: string;
    upgradeLabel: string;
    upgradeSub: string;
    relicActiveSub: string;
    relicAutoSub: string;
    relicEquippedAlready: string;
    relicReplacePromptFmt: string;
    relicReplaceTotemFmt: string;
    potionHealedFmt: string;
    aegisActivated: string;
    aegisBlocked: string;
    totemAutoHint: string;
    totemTriggered: string;
    missingShardsFmt: string;
    pressReload: string;
    bannerRoomTreasure: string;
    bannerRoomShop: string;
    bannerRoomChallenge: string;
    challengeReward: string;
    shopSign: string;
    itemObtainedTitle: string;
    continueBtn: string;
    bannerWarden: string;
    promptInteract: string;
    plusHp: string;
    plusHalfHp: string;
    bannerReward: string;
    bannerCleared: string;
    pedestalUpgrade: string;
    pedestalUpgradeSub: string;
    descent: string;
    portalUsed: string;
    floorPortalReady: string;
    floorPortalPrompt: string;
    bossPhaseFmt: string;
    invulnerable: string;
    siphonShield: string;
    synergyUnlockedFmt: string;
    shopGreeting: string;
    weaponMaxLevel: string;
  };
  cosmetics: {
    title: string;
    subtitle: string;
    close: string;
    coinsLabel: string;
    tabPlayerSkins: string;
    tabMonsterSkins: string;
    tabPerks: string;
    buy: string;
    equip: string;
    equipped: string;
    maxed: string;
    levelFmt: string;
    earnHint: string;
    playerSkins: Record<PlayerSkinId, { name: string; desc: string }>;
    monsterSkins: Record<MonsterSkinId, { name: string; desc: string }>;
    perks: Record<MetaPerkId, { name: string; desc: string }>;
  };
  intro: {
    presents: string;
    tagline: string;
    skipHint: string;
  };
  tutorial: {
    title: string;
    subtitle: string;
    skipBtn: string;
    continueBtn: string;
    startMenuBtn: string;
    dummyLabel: string;
    reloadingLabel: string;
    stepMove: string;
    stepShoot: string;
    stepDash: string;
    stepReload: string;
    stepRelic: string;
    tipWeaponsTitle: string;
    tipWeaponsDesc: string;
    tipShopTitle: string;
    tipShopDesc: string;
    tipSaveTitle: string;
    tipSaveDesc: string;
  };
  saves: {
    title: string;
    subtitle: string;
    close: string;
    empty: string;
    playTime: string;
    startedAt: string;
    roomsFmt: string;
    killsFmt: string;
    resume: string;
    delete: string;
    confirmDelete: string;
  };
}

export const DICTIONARY: Record<Language, I18nStrings> = {
  es: {
    title: {
      play: 'JUGAR',
      resume: 'REANUDAR',
      settings: 'CONFIGURACIÓN',
      armory: 'ARMERÍA',
      bestiary: 'BESTIARIO',
      achievements: 'LOGROS',
      shop: 'TIENDA',
      loreLine: 'Adéntrate en la Cripta… y descubre lo que se esconde en la oscuridad.',
      quit: 'SALIR',
      reportIssue: 'Reportar un problema',
      githubRepo: 'GitHub del proyecto',
      studioSignature: 'Zstudio',
      bestFloor: 'Mejor piso',
      bestRoomsCleared: 'Salas completadas (récord)',
      completed: 'Completado',
      enemiesDefeated: 'Bajas (récord)',
      victories: 'Victorias',
      noRecord: 'Sin registros',
      langToggle: 'ES / EN',
      devStartFloor: 'DEV · Piso',
      installApp: 'Instalar app',
      betaBadge: 'BETA',
      betaNotice: 'Versión Beta en desarrollo activo — balance y contenido sujetos a cambios',
    },
    mobile: {
      rotateTitle: 'Gira tu dispositivo para jugar',
      rotateSubtitle: 'Neon Crypt se juega en orientación horizontal.',
      dash: 'DASH',
      reload: 'RECARGAR',
      activeReload: '¡ACTIVA!',
      autoBadge: 'AUTO',
      interact: 'USAR',
      pause: 'Pausa',
      movePadAria: 'Joystick de movimiento',
      aimPadAria: 'Joystick de apuntado y disparo',
    },
    updater: {
      sectionTitle: 'Actualizaciones',
      currentVersionLabel: 'Versión actual',
      checkButton: 'Buscar actualizaciones',
      retryButton: 'Reintentar búsqueda',
      checking: 'Buscando actualizaciones...',
      checkingShort: 'Buscando...',
      upToDate: 'Al día',
      downloadingFmt: 'Descargando {version} · {pct}%',
      availableFmt: 'Actualización {version} disponible',
      updateButtonFmt: 'Actualizar a {version}',
      restartButton: 'Reiniciar para actualizar',
      readyNote: 'Lista para reiniciar e instalar',
      unavailableDev: 'Actualizaciones solo en build instalado',
      unavailableNotAppImage: 'Actualizaciones solo disponibles en AppImage',
      unavailableUnsupported: 'Actualizaciones no disponibles en este entorno',
      errorFallback: 'No se pudo comprobar actualizaciones',
      confirmRunWarning: 'Se cerrará la partida actual. ¿Reiniciar y actualizar?',
      confirmRestart: 'Reiniciar y actualizar',
      cancelConfirm: 'Cancelar',
    },
    reportModal: {
      title: 'REPORTAR UN PROBLEMA',
      subtitle: 'Prepara un issue en GitHub con versión del juego y datos del sistema',
      categoryLabel: 'Tipo',
      categories: {
        bug: 'Error / Bug',
        balance: 'Balance',
        controls: 'Controles / UI',
        performance: 'Rendimiento / FPS',
        other: 'Otro',
      },
      summaryLabel: 'Resumen breve',
      summaryPlaceholder: 'Ej. El sonido de interfaz no se guarda tras reiniciar',
      stepsLabel: 'Pasos para reproducirlo (opcional)',
      stepsPlaceholder: '1. Abrir configuración\n2. ...\n3. Observar resultado',
      envLabel: 'Entorno adjunto automáticamente',
      openGithub: 'Abrir Issue en GitHub',
      cancel: 'Cancelar',
      missingSummary: 'Escribe un resumen breve antes de abrir GitHub.',
    },
    floors: {
      1: { name: 'Cripta', banner: 'PISO 1 · CRIPTA', subtitle: 'Cajas y barriles explosivos' },
      2: { name: 'Reactor', banner: 'PISO 2 · REACTOR', subtitle: 'Suelos electrificados y láseres cíclicos' },
      3: { name: 'Vacío', banner: 'PISO 3 · VACÍO', subtitle: 'Zonas oscuras y portales dimensionales' },
      4: { name: 'Fundición', banner: 'PISO 4 · FUNDICIÓN', subtitle: 'Canales de magma y martillos sísmicos' },
      5: { name: 'Cámara Cero', banner: 'PISO 5 · CÁMARA CERO', subtitle: 'Cristales glaciares y rayos prismáticos' },
    },
    achievements: {
      title: 'LOGROS',
      unlocked: 'OBTENIDO',
      locked: 'BLOQUEADO',
      close: 'Cerrar',
      items: {
        first_blood: { name: 'Primera Baja', desc: 'Derrota a tu primer enemigo.' },
        floor_2: { name: 'Al Reactor', desc: 'Alcanza el Piso 2 · El Reactor.' },
        floor_3: { name: 'Hacia el Vacío', desc: 'Alcanza el Piso 3 · El Vacío.' },
        floor_4: { name: 'Forjador', desc: 'Alcanza el Piso 4 · La Fundición.' },
        floor_5: { name: 'Cámara Cero', desc: 'Alcanza el Piso 5 · Cámara Cero.' },
        campaign_clear: { name: 'Soberano de la Cripta', desc: 'Completa los 5 pisos y vence a Cryo-Seraph.' },
        room_sweeper: { name: 'Explorador Implacable', desc: 'Despeja 12 o más salas en una partida.' },
        slayer_100: { name: 'Centurión', desc: 'Derrota 100 enemigos en una sola partida.' },
        challenge_clear: { name: 'Desafío Superado', desc: 'Completa una Sala de Desafío en Pisos 2–5.' },
        first_synergy: { name: 'Alquimia Cuántica', desc: 'Activa tu primera sinergia de Pulse Carbine.' },
        relic_master: { name: 'Portador de Reliquias', desc: 'Equipa una reliquia de segunda mano.' },
      },
    },
    armory: {
      title: 'ARMERÍA Y BESTIARIO',
      relicsTab: 'Reliquias',
      relicModeActive: 'ACTIVO',
      relicModeAuto: 'AUTOMÁTICO',
      relicCostLabel: 'Base',
      enemiesTab: 'Enemigos',
      controlsTab: 'Controles',
      synergiesSection: 'Sinergias de la Pulse Carbine',
      synergyTag: 'SINERGIA',
      tier2UpgradesSection: 'Mejoras Tier 2 (Piso 3+)',
      close: 'Cerrar',
      infinite: 'Infinita',
      mag: 'Cargador',
      reserve: 'Reserva',
      dmg: 'Daño',
      hpLabel: 'Vida',
      floorLabel: 'Piso',
      bossTag: 'Jefe',
      scalesFloor2Note: 'P3–P5: ×2.8 / ×3.4 / ×4.0',
      scalesFloor3Note: 'P4–P5: ×3.4 / ×4.0',
      scalesFloor4Note: 'P5: ×4.0 base',
      scalesFloor1Note: 'P2–P5: ×1.8 / ×2.8 / ×3.4 / ×4.0',
      ecoSplitFmt: 'División: 2×{hp} Vida',
      arrowsLabel: 'Flechas',
      shiftLabel: 'Shift',
      controls: [
        { action: 'Moverse', keys: 'WASD / Flechas' },
        { action: 'Apuntar y Disparar', keys: 'Ratón' },
        { action: 'Recargar / Recarga Activa', keys: 'R' },
        { action: 'Cambiar Arma', keys: 'Q / E / 1-2 / Rueda' },
        { action: 'Dash', keys: 'Espacio / Shift' },
        { action: 'Interactuar', keys: 'F' },
        { action: 'Pausa', keys: 'P / Esc' },
        { action: 'Silenciar', keys: 'M' },
        { action: 'Mostrar FPS', keys: 'F3' },
        { action: 'Minimapa simple / ampliado', keys: 'Tab' },
      ],
      enemies: {
        rusher: { name: 'Rusher', role: 'Embiste directo a velocidad letal' },
        sniper: { name: 'Sniper', role: 'Apunta con láser de alta precisión' },
        shotgunner: { name: 'Shotgunner', role: 'Dispara ráfaga dispersa en cono' },
        orbiter: { name: 'Orbiter', role: 'Orbita disparando proyectiles' },
        shieldbearer: { name: 'Shieldbearer', role: 'Escudo frontal indestructible' },
        predictor: { name: 'Predictor', role: 'Dispara proyectiles predictivos' },
        hex_caster: { name: 'Hex Caster', role: 'Lanza proyectiles en patrón hexagonal' },
        chispa: { name: 'Chispa', role: 'Veloz; deja un rastro eléctrico breve al embestir' },
        artillero: { name: 'Artillero', role: 'Dispara en arco marcando la zona de impacto' },
        blindado: { name: 'Blindado', role: 'Escudo frontal reforzado; flanquea su núcleo' },
        sombra: { name: 'Sombra', role: 'Se teletransporta detrás tras un aviso visible' },
        devorador: { name: 'Devorador', role: 'Atrae al jugador con un vórtice de vacío' },
        eco: { name: 'Eco', role: 'Al morir se divide en dos ecos menores' },
        forjador: { name: 'Forjador', role: 'Golpea el suelo creando charcos temporales de magma' },
        piroclasto: { name: 'Piroclasto', role: 'Lanzallamas en cono corto; flanquea o esquiva con dash' },
        brasa: { name: 'Brasa', role: 'Presiona rápido y detona una nova ígnea al morir' },
        prisma: { name: 'Prisma', role: 'Dispara orbes que se fragmentan en 3 esquirlas lentas' },
        glaciar: { name: 'Glaciar', role: 'Crea zonas de escarcha que ralentizan y lanza picas de hielo' },
        serafin: { name: 'Serafín', role: 'Emite anillos y cruces geométricas con huecos limpios' },
        boss: { name: 'Warden Core', role: 'Guardián supremo de la cripta' },
      },
      bosses: {
        warden: { name: 'Warden Core', subtitle: 'Guardián de la Cripta', role: 'Espiral, barrido, embestida y súbditos' },
        ibera_lord: { name: 'Ibera Lord', subtitle: 'Soberano del Reactor Sumergido', role: '3 fases · Oleadas eléctricas, embestidas y Chispas' },
        nameless: { name: 'Nameless', subtitle: 'Arquitecto del Vacío', role: '4 fases · Copias falsas, arena menguante, espirales y portales' },
        crucible: { name: 'The Crucible', subtitle: 'Coloso de La Fundición', role: '4 fases · Martillazos sísmicos, franjas de magma, escoria y Brasas' },
        cryo_seraph: { name: 'Cryo-Seraph', subtitle: 'Ángel de la Cámara Cero', role: '5 fases · Rosas estelares, rayos prismáticos giratorios y lluvia astral' },
      },
    },
    settings: {
      title: 'CONFIGURACIÓN',
      language: 'Idioma / Language',
      langEs: 'Español',
      langEn: 'English',
      audioSection: 'Audio',
      masterVolume: 'Volumen Maestro',
      sfxVolume: 'Volumen Efectos',
      uiVolume: 'Volumen de Interfaz',
      musicVolume: 'Volumen Música',
      muteAll: 'Silenciar Todo',
      tabs: {
        audio: 'Audio',
        display: 'Pantalla',
        gameplay: 'Juego',
        minimap: 'Minimapa',
        controls: 'Controles',
        updates: 'Sistema',
      },
      on: 'Activado',
      off: 'Desactivado',
      displaySection: 'Pantalla',
      resolution: 'Resolución',
      resolutionAuto: 'Automática',
      fullscreen: 'Pantalla Completa',
      brightness: 'Brillo',
      performanceSection: 'Rendimiento',
      showFps: 'Mostrar FPS',
      showFpsHint: 'Muestra contador de fotogramas por segundo',
      fpsLimit: 'Límite de FPS',
      fpsUnlimited: 'Ilimitado',
      particleIntensity: 'Intensidad de Partículas',
      visualQuality: 'Calidad Visual',
      qualityHigh: 'Alta',
      qualityMedium: 'Media',
      qualityLow: 'Baja',
      qualityHint: 'Controla la iluminación dinámica 2D y partículas ambientales.',
      retroEffects: 'Efectos Retro CRT',
      retroEffectsHint: 'Activa líneas de escaneo, brillo de fósforo y aberración cromática.',
      particlesOff: 'Sin partículas',
      particlesLow: 'Baja',
      particlesMedium: 'Media',
      particlesHigh: 'Alta',
      controlsSection: 'Teclas y Controles',
      controlsHint: 'Pulsa una acción para reasignar su tecla (Esc cancela; Esc, Tab, F1–F12, Meta y CapsLock están reservadas).',
      pressKeyHint: 'Pulsa una tecla...',
      reservedKeyError: 'Tecla reservada del sistema (Esc, Tab, F1–F12, Meta, CapsLock). Elige otra.',
      swappedNoticeFmt: 'Tecla intercambiada con: {action}',
      resetControls: 'Restablecer controles',
      keyActions: {
        moveUp: 'Mover arriba',
        moveDown: 'Mover abajo',
        moveLeft: 'Mover izquierda',
        moveRight: 'Mover derecha',
        dash: 'Dash',
        reload: 'Recargar',
        interact: 'Interactuar',
        useOffhand: 'Usar Segunda Mano',
        pause: 'Pausa',
        mute: 'Silenciar',
      },
      gameFeelSection: 'Sensación de Juego',
      screenShake: 'Vibración de Pantalla',
      shake100: 'Completa',
      shake50: 'Media',
      shake0: 'Sin vibración',
      damageNumbers: 'Números de Daño',
      autoReload: 'Recarga Automática',
      reticleSection: 'Retícula',
      reticleShape: 'Forma de Retícula',
      shapeCrosshair: 'Cruz',
      shapeRing: 'Anillo',
      shapeDot: 'Punto',
      reticleColor: 'Color de Retícula',
      colorCyan: 'Cian Neón',
      colorGreen: 'Verde Esmeralda',
      colorAmber: 'Ámbar',
      colorWhite: 'Blanco',
      livePreview: 'VISTA PREVIA',
      resetDefaults: 'Restaurar Valores',
      minimapSection: 'Minimapa',
      minimapSize: 'Tamaño del minimapa',
      minimapSmall: 'Pequeño',
      minimapMedium: 'Mediano',
      minimapLarge: 'Grande',
      minimapOpacity: 'Opacidad del minimapa',
      minimapShowLegend: 'Mostrar leyenda',
      minimapShowShop: 'Mostrar tienda',
      minimapShowTreasure: 'Mostrar tesoro',
      minimapShowFloorNumber: 'Mostrar número de piso',
      close: 'Cerrar',
    },
    pause: {
      title: 'JUEGO PAUSADO',
      resume: 'Continuar',
      settings: 'Configuración',
      restart: 'Reiniciar Partida',
      mainMenu: 'Menú Principal',
    },
    upgrade: {
      title: 'MEJORA DE NÚCLEO',
      subtitle: 'Selecciona una modificación cuántica para tu equipo',
      tier2Badge: 'TIER 2',
      commonBadge: 'COMÚN',
      rareBadge: 'RARA · T2',
    },
    end: {
      victoryTitle: '¡SECTOR PURIFICADO!',
      defeatTitle: 'NÚCLEO DESTRUIDO',
      victoryDesc: 'Has conquistado los 5 pisos, derrotado a Cryo-Seraph y purificado la cripta cuántica.',
      defeatDesc: 'Tus sistemas colapsaron. El sector permanece oscuro.',
      enemies: 'Enemigos derribados',
      rooms: 'Salas completadas',
      time: 'Tiempo transcurrido',
      upgrades: 'Mejoras obtenidas',
      shards: 'Esquirlas recolectadas',
      newRun: 'Nueva Partida',
      menu: 'Menú Principal',
    },
    hud: {
      hpLabel: 'VIDA',
      shieldLabel: 'ESCUDO',
      dash: 'DASH',
      dashReady: 'LISTO',
      hostiles: 'Hostiles',
      clear: 'LIBRE',
      emptySlot: 'Ranura Vacía',
      offhandLabel: 'Segunda mano',
      autoBadge: 'AUTO',
      aegisActiveLabel: 'AEGIS',
      reloading: 'RECARGANDO',
      reloadLocked: 'BLOQUEADO',
      reloadHint: 'Pulsa R para recarga activa',
      mute: 'SILENCIADO',
      unmute: 'AUDIO ACTIVO',
      pause: 'PAUSA',
      dmgNumbersToggle: 'Daño en pantalla',
      minimapLabel: 'MAPA DEL SECTOR',
      minimapLegendTreasure: 'Tesoro',
      minimapLegendShop: 'Tienda',
      minimapLegendChallenge: 'Desafío',
      minimapLegendBoss: 'Jefe',
      fastTravelHint: 'Clic para Viaje Rápido',
      bossName: 'WARDEN CORE',
      bossPhase2: '¡FASE 2 - SOBRECARGA CRÍTICA!',
      bossPhaseFmt: 'FASE {phase}/{max}',
      bossInvulnerable: 'BARRERA',
      floorPortalPrompt: '[{key}] DESCENDER AL PISO {floor}',
      fpsLabel: 'FPS',
      weaponInventoryLabel: 'Inventario de armas',
      empoweredShotsTitle: 'Disparos potenciados',
      shardsLabel: 'Esquirlas de datos',
      activeUpgradesLabel: 'Mejoras activas',
      reloadLabel: 'RECARGA',
      floorShort: 'P',
      minimapSimple: 'Simple',
      minimapExpanded: 'Ampliado',
      minimapToggleHint: 'Alternar minimapa [Tab]',
    },
    bosses: {
      warden: { name: 'WARDEN CORE', subtitle: 'Guardián de la Cripta' },
      ibera_lord: { name: 'IBERA LORD', subtitle: 'Soberano del Reactor Sumergido' },
      nameless: { name: 'NAMELESS', subtitle: 'Arquitecto del Vacío' },
      crucible: { name: 'THE CRUCIBLE', subtitle: 'Coloso de La Fundición' },
      cryo_seraph: { name: 'CRYO-SERAPH', subtitle: 'Ángel de la Cámara Cero' },
    },
    elites: {
      swift: 'VELOZ',
      armored: 'BLINDADO',
      explosive: 'EXPLOSIVO',
    },
    rooms: {
      start: 'Inicio',
      combat: 'Combate',
      treasure: 'Tesoro',
      shop: 'Tienda',
      challenge: 'Desafío',
      boss: 'Jefe',
    },
    weapons: {
      pulse: { name: 'Pulse Carbine', shortRole: 'Infinita · Cadencia estable' },
      smg: { name: 'Viper SMG', shortRole: 'Ráfaga veloz · Cargador amplio' },
      shotgun: { name: 'Crypt Scatter', shortRole: 'Perdigones · Gran impacto cercano' },
      rail: { name: 'Void Railgun', shortRole: 'Perforante · Velocidad extrema' },
      plasma_blaster: { name: 'Inferno Cannon', shortRole: 'Explosiva · Onda ígnea de área' },
    },
    relics: {
      healing_potion: {
        name: 'Poción de Curación',
        shortRole: 'Cura +3 HP al instante',
        description: 'Restaura 3 puntos de vida sin superar el máximo. No se gasta si ya tienes la vida llena.',
      },
      aegis_core: {
        name: 'Núcleo Aegis',
        shortRole: 'Escudo lleno + 2.5 s inmune',
        description: 'Recarga todo tu escudo y despliega una barrera absorbente de energía durante 2.5 s.',
      },
      immortality_totem: {
        name: 'Tótem Inmortal',
        shortRole: 'Auto-revive al morir',
        description: 'Se activa automáticamente ante un golpe letal: revive con 50% HP, escudo lleno, 2.2 s invulnerable y limpia proyectiles cercanos.',
      },
      emp_pulse: {
        name: 'Pulso EMP',
        shortRole: 'Limpia balas y morteros + aturde 2 s',
        description: 'Emite una onda electromagnética que borra proyectiles enemigos, morteros pendientes y vórtices, y aturde 2 s a los enemigos comunes.',
      },
    },
    upgrades: {
      multishot: {
        name: 'Disparo Múltiple',
        shortLabel: 'Multi',
        description: 'Divide tu cañón en ráfagas simultáneas en abanico.',
        effectText: '+1 proyectil por disparo · -10% daño por bala',
      },
      ricochet: {
        name: 'Balas Rebotantes',
        shortLabel: 'Rebote',
        description: 'Los proyectiles rebotan con precisión contra muros y pilares.',
        effectText: '+2 rebotes en muros y pilares',
      },
      piercing: {
        name: 'Munición Perforante',
        shortLabel: 'Perforar',
        description: 'Atraviesa enemigos en línea reduciendo ligeramente el daño sucesivo.',
        effectText: '+1 perforación · -25% daño tras cada impacto',
      },
      homing: {
        name: 'Balas Teledirigidas',
        shortLabel: 'Homing',
        description: 'Guía magnética que curva tus balas hacia el objetivo más cercano.',
        effectText: 'Seguimiento automático acumulable',
      },
      heavy: {
        name: 'Calibre Pesado',
        shortLabel: 'Pesado',
        description: 'Núcleos de plasma de gran tamaño y alto impacto cinético.',
        effectText: '+40% daño · +30% tamaño · -15% cadencia',
      },
      overclock: {
        name: 'Overclock',
        shortLabel: 'Overclock',
        description: 'Acelera el núcleo motriz y los actuadores de disparo.',
        effectText: '+35% cadencia de fuego · +20% velocidad',
      },
      vitality: {
        name: 'Contenedor Extra',
        shortLabel: 'Vitalidad',
        description: 'Refuerza el blindaje cuántico y restaura integridad celular.',
        effectText: '+1 corazón máximo · Cura 1 corazón completo',
      },
      explosive_rounds: {
        name: 'Munición Explosiva',
        shortLabel: 'Explosiva',
        description: 'Los impactos detonan una onda de energía que daña a enemigos cercanos.',
        effectText: 'Splash de área al impactar (sin daño propio)',
      },
      chain_lightning: {
        name: 'Arco Voltaico',
        shortLabel: 'Voltaico',
        description: 'Cada impacto libera una descarga que salta a enemigos cercanos.',
        effectText: 'Salta a 1–2 enemigos cercanos con daño parcial',
      },
      cryo_rounds: {
        name: 'Balas Criogénicas',
        shortLabel: 'Criogénica',
        description: 'Proyectiles helados que ralentizan brevemente a enemigos comunes.',
        effectText: 'Ralentiza enemigos comunes al impactar',
      },
      shield_siphon: {
        name: 'Sifón de Escudo',
        shortLabel: 'Sifón',
        description: 'Absorbe energía residual de los enemigos derrotados para restaurar escudo.',
        effectText: 'Cada 5 bajas restaura +1 punto de escudo',
      },
    },
    synergies: {
      prism_beam_synergy: {
        name: 'Haz Prismático',
        combo: 'Perforante + Rebote',
        effect: '+25% velocidad de proyectil · Trazo prismático brillante · +15% de daño',
      },
      plasma_cannon_synergy: {
        name: 'Cañón de Plasma',
        combo: 'Disparo Múltiple + Calibre Pesado',
        effect: 'Mayor empuje contra enemigos comunes y destello de impacto reforzado',
      },
      storm_bounce_synergy: {
        name: 'Tormenta Rebotante',
        combo: 'Balas Rebotantes + Arco Voltaico',
        effect: 'Cada rebote sobrecarga la bala: +1 salto eléctrico y +25% de daño de arco',
      },
      cluster_nova_synergy: {
        name: 'Nova de Fragmentación',
        combo: 'Disparo Múltiple + Munición Explosiva',
        effect: 'Las explosiones lanzan 2 esquirlas de plasma adicionales sin daño propio',
      },
    },
    feedback: {
      sectorGenerated: 'Sector generado',
      roomCleared: 'Sala despejada',
      reward: '¡Recompensa desbloqueada!',
      bossWarden: '¡Alerta de Guardián!',
      bossPhase2: '¡Fase 2 activada!',
      treasure: 'Cofre de tesoro abierto',
      shop: 'Terminal de tienda conectado',
      stockUpdated: 'STOCK ACTUALIZADO',
      pulseCarbine: 'PULSE CARBINE',
      activeReload: '¡RECARGA ACTIVA!',
      reloadJam: 'FALLO',
      shieldHit: 'ESCUDO',
      blocked: 'BLOQUEADO',
      maxHp: 'VIDA AL MÁXIMO',
      maxShield: 'ESCUDO LLENO',
      missingShards: 'Esquirlas insuficientes',
      plusShield: '+1 ESCUDO',
      needReload: 'Recargando...',
      healLabel: 'Restaurar Núcleo',
      healSub: 'Cura 2 de HP',
      shieldLabel: 'Blindaje Cuántico',
      shieldSub: 'Añade 1 punto de escudo',
      rerollLabel: 'Reescanear Tienda',
      rerollSub: 'Cambia el inventario disponible',
      upgradeLabel: 'Módulo de Mejora',
      upgradeSub: 'Mejora pasiva aleatoria',
      relicActiveSub: 'Reliquia activa',
      relicAutoSub: 'Auto-revive al morir',
      relicEquippedAlready: 'YA EQUIPADA',
      relicReplacePromptFmt: '[{key}] REEMPLAZAR',
      relicReplaceTotemFmt: '[{key}] CAMBIAR TÓTEM',
      potionHealedFmt: '+{amount} HP',
      aegisActivated: 'BARRERA AEGIS',
      aegisBlocked: 'AEGIS',
      totemAutoHint: 'AUTOMÁTICO AL MORIR',
      totemTriggered: '¡TÓTEM ACTIVADO!',
      missingShardsFmt: 'FALTAN {count} ◆',
      pressReload: 'PULSA R',
      bannerRoomTreasure: 'TESORO',
      bannerRoomShop: 'TIENDA',
      bannerRoomChallenge: 'SALA DE DESAFÍO',
      challengeReward: '¡DESAFÍO SUPERADO! +10 ◆',
      shopSign: 'TIENDA',
      itemObtainedTitle: '¡Objeto obtenido!',
      continueBtn: 'Continuar',
      bannerWarden: 'THE WARDEN',
      promptInteract: 'PULSAR F',
      plusHp: '+1 ♥',
      plusHalfHp: '+½♥',
      bannerReward: 'RECOMPENSA',
      bannerCleared: 'DESPEJADA',
      pedestalUpgrade: 'MEJORA',
      pedestalUpgradeSub: 'Elige 1 de 3',
      descent: 'DESCENDIENDO AL SIGUIENTE PISO...',
      portalUsed: 'TELETRANSPORTE',
      floorPortalReady: 'PORTAL AL PISO {floor} ACTIVO',
      floorPortalPrompt: '[{key}] DESCENDER AL PISO {floor}',
      bossPhaseFmt: '¡FASE {phase} ACTIVADA!',
      invulnerable: 'INVULNERABLE',
      siphonShield: '+1 ESCUDO (SIFÓN)',
      synergyUnlockedFmt: 'SINERGIA: {name}',
      shopGreeting: '¿Algo que te interese?',
      weaponMaxLevel: 'NIVEL MÁXIMO',
    },
    cosmetics: {
      title: 'TIENDA CÓSMICA',
      subtitle: 'Gasta las monedas obtenidas en tus partidas en aspectos y mejoras permanentes',
      close: 'Cerrar',
      coinsLabel: 'MONEDAS',
      tabPlayerSkins: 'HÉROE',
      tabMonsterSkins: 'MONSTRUOS',
      tabPerks: 'MEJORAS',
      buy: 'COMPRAR',
      equip: 'EQUIPAR',
      equipped: 'EQUIPADO',
      maxed: 'MÁX.',
      levelFmt: 'NV. {lv}/{max}',
      earnHint: 'Consigue monedas recogiendo esquirlas, despejando salas (+5) y venciendo jefes (+25).',
      playerSkins: {
        classic: { name: 'Explorador Clásico', desc: 'Traje estándar de la Cripta con visor cian.' },
        crimson_knight: { name: 'Caballero Carmesí', desc: 'Armadura teñida de rubí forjada en la batalla.' },
        golden_ace: { name: 'As Dorado', desc: 'Acabado reluciente de oro macizo y luz solar.' },
        void_phantom: { name: 'Espectro del Vacío', desc: 'Silueta violeta bañada en energía dimensional.' },
        cryo_valkyrie: { name: 'Valquiria Criogénica', desc: 'Blindaje escarchado de la Cámara Cero.' },
      },
      monsterSkins: {
        classic: { name: 'Clásico', desc: 'Aspecto original de las criaturas de la Cripta.' },
        gilded_crypt: { name: 'Cripta Dorada', desc: 'Enemigos con aura áurea y reliquias antiguas.' },
        blood_moon: { name: 'Luna Sangrienta', desc: 'Criaturas bajo un resplandor carmesí oscuro.' },
        toxic_neon: { name: 'Neón Tóxico', desc: 'Mutación bioluminiscente verde radiactivo.' },
      },
      perks: {
        starter_shards: { name: 'Bolsa Inicial', desc: '+4 Esquirlas iniciales al empezar cada partida.' },
        starter_heart: { name: 'Vitalidad Base', desc: '+1 Corazón máximo inicial por nivel.' },
        starter_shield: { name: 'Aegis de Reserva', desc: '+1 Escudo inicial y máximo por nivel.' },
        lucky_loot: { name: 'Suerte del Botín', desc: '+15% de monedas ganadas por nivel.' },
      },
    },
    intro: {
      presents: 'PRESENTA',
      tagline: 'SOBREVIVE A LOS 5 PISOS',
      skipHint: 'Pulsa cualquier tecla o haz clic para saltar',
    },
    tutorial: {
      title: 'ENTRENAMIENTO INICIAL',
      subtitle: 'Prueba los controles básicos antes de entrar a la Cripta',
      skipBtn: 'Saltar tutorial',
      continueBtn: 'Ir al menú',
      startMenuBtn: 'Entrar al menú',
      dummyLabel: 'DIANA',
      reloadingLabel: 'RECARGANDO...',
      stepMove: 'Moverse',
      stepShoot: 'Apuntar y disparar',
      stepDash: 'Dash (invulnerable)',
      stepReload: 'Recargar arma',
      stepRelic: 'Usar / recoger reliquia',
      tipWeaponsTitle: 'Armas (1–5) y Mejoras (U)',
      tipWeaponsDesc: 'Al ganar salas aparecen nuevas armas. Mejóralas en partida con esquirlas usando U.',
      tipShopTitle: 'Tienda y Monedas',
      tipShopDesc: 'Las monedas que ganes en partidas se guardan para desbloquear skins y mejoras base.',
      tipSaveTitle: 'Guardado Automático',
      tipSaveDesc: 'Tu progreso se guarda en ranuras múltiples hasta morir o ganar. ¡Muerte permanente!',
    },
    saves: {
      title: 'REANUDAR PARTIDA',
      subtitle: 'Elige una partida en curso. Si mueres, la ranura se elimina permanentemente.',
      close: 'Cerrar',
      empty: 'No hay partidas guardadas.',
      playTime: 'Tiempo jugado',
      startedAt: 'Iniciada',
      roomsFmt: 'Salas {cleared}/{total}',
      killsFmt: 'Bajas: {count}',
      resume: 'REANUDAR',
      delete: 'BORRAR',
      confirmDelete: '¿BORRAR?',
    },
  },
  en: {
    title: {
      play: 'PLAY',
      resume: 'CONTINUE',
      settings: 'SETTINGS',
      armory: 'ARMORY',
      bestiary: 'BESTIARY',
      achievements: 'ACHIEVEMENTS',
      shop: 'SHOP',
      loreLine: 'Step into the Crypt… and uncover what lurks in the dark.',
      quit: 'QUIT',
      reportIssue: 'Report an issue',
      githubRepo: 'Project GitHub',
      studioSignature: 'Zstudio',
      bestFloor: 'Best Floor',
      bestRoomsCleared: 'Rooms Cleared (Best)',
      completed: 'Completed',
      enemiesDefeated: 'Kills (Best)',
      victories: 'Victories',
      noRecord: 'No records yet',
      langToggle: 'ES / EN',
      devStartFloor: 'DEV · Floor',
      installApp: 'Install app',
      betaBadge: 'BETA',
      betaNotice: 'Active Beta build — balance and content subject to change',
    },
    mobile: {
      rotateTitle: 'Rotate your device to play',
      rotateSubtitle: 'Neon Crypt plays best in landscape orientation.',
      dash: 'DASH',
      reload: 'RELOAD',
      activeReload: 'ACTIVE!',
      autoBadge: 'AUTO',
      interact: 'USE',
      pause: 'Pause',
      movePadAria: 'Movement joystick',
      aimPadAria: 'Aim and fire joystick',
    },
    updater: {
      sectionTitle: 'Updates',
      currentVersionLabel: 'Current version',
      checkButton: 'Check for updates',
      retryButton: 'Retry check',
      checking: 'Checking for updates...',
      checkingShort: 'Checking...',
      upToDate: 'Up to date',
      downloadingFmt: 'Downloading {version} · {pct}%',
      availableFmt: 'Update {version} available',
      updateButtonFmt: 'Update to {version}',
      restartButton: 'Restart to update',
      readyNote: 'Ready to restart & install',
      unavailableDev: 'Updates available in installed build only',
      unavailableNotAppImage: 'Auto-updates require running the AppImage',
      unavailableUnsupported: 'Updates unavailable in this environment',
      errorFallback: 'Could not check for updates',
      confirmRunWarning: 'Current run will close. Restart and update?',
      confirmRestart: 'Restart & update',
      cancelConfirm: 'Cancel',
    },
    reportModal: {
      title: 'REPORT AN ISSUE',
      subtitle: 'Opens a pre-filled GitHub issue with app version and system metadata',
      categoryLabel: 'Category',
      categories: {
        bug: 'Bug / Defect',
        balance: 'Balance',
        controls: 'Controls / UI',
        performance: 'Performance / FPS',
        other: 'Other',
      },
      summaryLabel: 'Short summary',
      summaryPlaceholder: 'E.g. UI volume slider resets after closing',
      stepsLabel: 'Steps to reproduce (optional)',
      stepsPlaceholder: '1. Open Settings\n2. ...\n3. Observe behavior',
      envLabel: 'Automatically attached metadata',
      openGithub: 'Open GitHub Issue',
      cancel: 'Cancel',
      missingSummary: 'Please enter a short summary before opening GitHub.',
    },
    floors: {
      1: { name: 'Crypt', banner: 'FLOOR 1 · CRYPT', subtitle: 'Crates and chain-exploding barrels' },
      2: { name: 'Reactor', banner: 'FLOOR 2 · REACTOR', subtitle: 'Electrified floors and cycling lasers' },
      3: { name: 'Void', banner: 'FLOOR 3 · VOID', subtitle: 'Dark zones and dimensional portals' },
      4: { name: 'Foundry', banner: 'FLOOR 4 · FOUNDRY', subtitle: 'Magma channels and seismic hammers' },
      5: { name: 'Zero Chamber', banner: 'FLOOR 5 · ZERO CHAMBER', subtitle: 'Glacial crystals and prismatic beams' },
    },
    achievements: {
      title: 'ACHIEVEMENTS',
      unlocked: 'UNLOCKED',
      locked: 'LOCKED',
      close: 'Close',
      items: {
        first_blood: { name: 'First Blood', desc: 'Defeat your first enemy.' },
        floor_2: { name: 'Into the Reactor', desc: 'Reach Floor 2 · The Reactor.' },
        floor_3: { name: 'Into the Void', desc: 'Reach Floor 3 · The Void.' },
        floor_4: { name: 'Forged in Fire', desc: 'Reach Floor 4 · The Foundry.' },
        floor_5: { name: 'Zero Chamber', desc: 'Reach Floor 5 · Zero Chamber.' },
        campaign_clear: { name: 'Crypt Sovereign', desc: 'Clear all 5 floors and defeat Cryo-Seraph.' },
        room_sweeper: { name: 'Relentless Explorer', desc: 'Clear 12 or more rooms in a single run.' },
        slayer_100: { name: 'Centurion', desc: 'Defeat 100 enemies in a single run.' },
        challenge_clear: { name: 'Challenge Cleared', desc: 'Clear a Challenge Room on Floors 2–5.' },
        first_synergy: { name: 'Quantum Alchemy', desc: 'Activate your first Pulse Carbine synergy.' },
        relic_master: { name: 'Relic Bearer', desc: 'Equip an offhand relic.' },
      },
    },
    armory: {
      title: 'ARMORY & BESTIARY',
      relicsTab: 'Relics',
      relicModeActive: 'ACTIVE',
      relicModeAuto: 'AUTOMATIC',
      relicCostLabel: 'Base',
      enemiesTab: 'Enemies',
      controlsTab: 'Controls',
      synergiesSection: 'Pulse Carbine Synergies',
      synergyTag: 'SYNERGY',
      tier2UpgradesSection: 'Tier 2 Upgrades (Floor 3+)',
      close: 'Close',
      infinite: 'Infinite',
      mag: 'Mag',
      reserve: 'Reserve',
      dmg: 'Dmg',
      hpLabel: 'HP',
      floorLabel: 'Floor',
      bossTag: 'Boss',
      scalesFloor2Note: 'F3–F5: ×2.8 / ×3.4 / ×4.0',
      scalesFloor3Note: 'F4–F5: ×3.4 / ×4.0',
      scalesFloor4Note: 'F5: ×4.0 base',
      scalesFloor1Note: 'F2–F5: ×1.8 / ×2.8 / ×3.4 / ×4.0',
      ecoSplitFmt: 'Split: 2×{hp} HP',
      arrowsLabel: 'Arrows',
      shiftLabel: 'Shift',
      controls: [
        { action: 'Move', keys: 'WASD / Arrows' },
        { action: 'Aim & Fire', keys: 'Mouse' },
        { action: 'Reload / Active Reload', keys: 'R' },
        { action: 'Switch Weapon', keys: 'Q / E / 1-2 / Wheel' },
        { action: 'Dash', keys: 'Space / Shift' },
        { action: 'Interact', keys: 'F' },
        { action: 'Pause', keys: 'P / Esc' },
        { action: 'Mute', keys: 'M' },
        { action: 'Toggle FPS', keys: 'F3' },
        { action: 'Simple / Expanded Minimap', keys: 'Tab' },
      ],
      enemies: {
        rusher: { name: 'Rusher', role: 'Dashes directly at lethal speed' },
        sniper: { name: 'Sniper', role: 'Aims with high-precision laser' },
        shotgunner: { name: 'Shotgunner', role: 'Fires wide cone spread' },
        orbiter: { name: 'Orbiter', role: 'Orbits while firing projectiles' },
        shieldbearer: { name: 'Shieldbearer', role: 'Indestructible frontal shield' },
        predictor: { name: 'Predictor', role: 'Fires predictive projectiles' },
        hex_caster: { name: 'Hex Caster', role: 'Launches projectiles in hexagonal pattern' },
        chispa: { name: 'Spark', role: 'Fast skirmisher leaving a brief electric trail' },
        artillero: { name: 'Artillery', role: 'Lobs arc shells marking the impact zone' },
        blindado: { name: 'Armored', role: 'Heavy frontal shield; flank its rear core' },
        sombra: { name: 'Shadow', role: 'Teleports behind you after a clear telegraph' },
        devorador: { name: 'Devourer', role: 'Pulls the player inward with a void vortex' },
        eco: { name: 'Echo', role: 'Splits into two smaller echoes on death' },
        forjador: { name: 'Forger', role: 'Slams the floor to spawn temporary magma pools' },
        piroclasto: { name: 'Pyroclast', role: 'Short-range flame cone; flank or dash through' },
        brasa: { name: 'Ember', role: 'Agile rusher that detonates an ember nova on death' },
        prisma: { name: 'Prism', role: 'Fires crystal orbs that split into 3 slow shards' },
        glaciar: { name: 'Glacier', role: 'Creates slowing frost zones and fires ice lances' },
        serafin: { name: 'Seraph', role: 'Emits clean geometric rings and cross volleys' },
        boss: { name: 'Warden Core', role: 'Supreme guardian of the crypt' },
      },
      bosses: {
        warden: { name: 'Warden Core', subtitle: 'Guardian of the Crypt', role: 'Spiral, fan sweep, charge, and minions' },
        ibera_lord: { name: 'Ibera Lord', subtitle: 'Sovereign of the Flooded Reactor', role: '3 phases · Electric water waves, charges, and Sparks' },
        nameless: { name: 'Nameless', subtitle: 'Architect of the Void', role: '4 phases · False clones, shrinking arena, spirals, and portals' },
        crucible: { name: 'The Crucible', subtitle: 'Colossus of The Foundry', role: '4 phases · Seismic rings, magma lanes, slag waves, and Embers' },
        cryo_seraph: { name: 'Cryo-Seraph', subtitle: 'Angel of the Zero Chamber', role: '5 phases · Star roses, rotating prism beams, and astral rain' },
      },
    },
    settings: {
      title: 'SETTINGS',
      language: 'Language / Idioma',
      langEs: 'Español',
      langEn: 'English',
      audioSection: 'Audio',
      masterVolume: 'Master Volume',
      sfxVolume: 'SFX Volume',
      uiVolume: 'UI Volume',
      musicVolume: 'Music Volume',
      muteAll: 'Mute All',
      tabs: {
        audio: 'Audio',
        display: 'Display',
        gameplay: 'Gameplay',
        minimap: 'Minimap',
        controls: 'Controls',
        updates: 'System',
      },
      on: 'Enabled',
      off: 'Disabled',
      displaySection: 'Display',
      resolution: 'Resolution',
      resolutionAuto: 'Auto',
      fullscreen: 'Fullscreen',
      brightness: 'Brightness',
      performanceSection: 'Performance',
      showFps: 'Show FPS',
      showFpsHint: 'Displays current frames per second counter',
      fpsLimit: 'FPS Limit',
      fpsUnlimited: 'Unlimited',
      particleIntensity: 'Particle Intensity',
      visualQuality: 'Visual Quality',
      qualityHigh: 'High',
      qualityMedium: 'Medium',
      qualityLow: 'Low',
      qualityHint: 'Controls dynamic 2D lighting and ambient biome particles.',
      retroEffects: 'Retro CRT Effects',
      retroEffectsHint: 'Enables scanlines, phosphor shimmer, and chromatic burst aberration.',
      particlesOff: 'Off',
      particlesLow: 'Low',
      particlesMedium: 'Medium',
      particlesHigh: 'High',
      controlsSection: 'Keybinds & Controls',
      controlsHint: 'Click an action to assign a new key (Esc cancels; Esc, Tab, F1–F12, Meta, and CapsLock are reserved).',
      pressKeyHint: 'Press a key...',
      reservedKeyError: 'System reserved key (Esc, Tab, F1–F12, Meta, CapsLock). Choose another.',
      swappedNoticeFmt: 'Key swapped with: {action}',
      resetControls: 'Reset Controls',
      keyActions: {
        moveUp: 'Move Up',
        moveDown: 'Move Down',
        moveLeft: 'Move Left',
        moveRight: 'Move Right',
        dash: 'Dash',
        reload: 'Reload',
        interact: 'Interact',
        useOffhand: 'Use Offhand Relic',
        pause: 'Pause',
        mute: 'Mute Audio',
      },
      gameFeelSection: 'Game Feel',
      screenShake: 'Screen Shake',
      shake100: 'Full',
      shake50: 'Half',
      shake0: 'Disabled',
      damageNumbers: 'Damage Numbers',
      autoReload: 'Auto Reload',
      reticleSection: 'Reticle',
      reticleShape: 'Reticle Shape',
      shapeCrosshair: 'Crosshair',
      shapeRing: 'Ring',
      shapeDot: 'Dot',
      reticleColor: 'Reticle Color',
      colorCyan: 'Neon Cyan',
      colorGreen: 'Emerald Green',
      colorAmber: 'Amber',
      colorWhite: 'White',
      livePreview: 'LIVE PREVIEW',
      resetDefaults: 'Reset Defaults',
      minimapSection: 'Minimap',
      minimapSize: 'Minimap Size',
      minimapSmall: 'Small',
      minimapMedium: 'Medium',
      minimapLarge: 'Large',
      minimapOpacity: 'Minimap Opacity',
      minimapShowLegend: 'Show Legend',
      minimapShowShop: 'Show Shop',
      minimapShowTreasure: 'Show Treasure',
      minimapShowFloorNumber: 'Show Floor Number',
      close: 'Close',
    },
    pause: {
      title: 'GAME PAUSED',
      resume: 'Resume',
      settings: 'Settings',
      restart: 'Restart Run',
      mainMenu: 'Main Menu',
    },
    upgrade: {
      title: 'CORE UPGRADE',
      subtitle: 'Select a quantum modification for your gear',
      tier2Badge: 'TIER 2',
      commonBadge: 'COMMON',
      rareBadge: 'RARE · T2',
    },
    end: {
      victoryTitle: 'SECTOR PURIFIED!',
      defeatTitle: 'CORE DESTROYED',
      victoryDesc: 'You conquered all 5 floors, defeated Cryo-Seraph, and purified the quantum crypt.',
      defeatDesc: 'Your systems collapsed. The sector remains in darkness.',
      enemies: 'Enemies defeated',
      rooms: 'Rooms cleared',
      time: 'Elapsed time',
      upgrades: 'Upgrades acquired',
      shards: 'Shards collected',
      newRun: 'New Run',
      menu: 'Main Menu',
    },
    hud: {
      hpLabel: 'HP',
      shieldLabel: 'SHIELD',
      dash: 'DASH',
      dashReady: 'READY',
      hostiles: 'Hostiles',
      clear: 'CLEAR',
      emptySlot: 'Empty Slot',
      offhandLabel: 'Offhand',
      autoBadge: 'AUTO',
      aegisActiveLabel: 'AEGIS',
      reloading: 'RELOADING',
      reloadLocked: 'LOCKED',
      reloadHint: 'Press R for active reload',
      mute: 'MUTED',
      unmute: 'AUDIO ON',
      pause: 'PAUSE',
      dmgNumbersToggle: 'Damage numbers',
      minimapLabel: 'SECTOR MAP',
      minimapLegendTreasure: 'Treasure',
      minimapLegendShop: 'Shop',
      minimapLegendChallenge: 'Challenge',
      minimapLegendBoss: 'Boss',
      fastTravelHint: 'Click to Fast Travel',
      bossName: 'WARDEN CORE',
      bossPhase2: 'PHASE 2 - CRITICAL OVERLOAD!',
      bossPhaseFmt: 'PHASE {phase}/{max}',
      bossInvulnerable: 'SHIELDED',
      floorPortalPrompt: '[{key}] DESCEND TO FLOOR {floor}',
      fpsLabel: 'FPS',
      weaponInventoryLabel: 'Weapon inventory',
      empoweredShotsTitle: 'Empowered shots',
      shardsLabel: 'Data Shards',
      activeUpgradesLabel: 'Active upgrades',
      reloadLabel: 'RELOAD',
      floorShort: 'F',
      minimapSimple: 'Simple',
      minimapExpanded: 'Expanded',
      minimapToggleHint: 'Toggle minimap [Tab]',
    },
    bosses: {
      warden: { name: 'WARDEN CORE', subtitle: 'Guardian of the Crypt' },
      ibera_lord: { name: 'IBERA LORD', subtitle: 'Sovereign of the Flooded Reactor' },
      nameless: { name: 'NAMELESS', subtitle: 'Architect of the Void' },
      crucible: { name: 'THE CRUCIBLE', subtitle: 'Colossus of The Foundry' },
      cryo_seraph: { name: 'CRYO-SERAPH', subtitle: 'Angel of the Zero Chamber' },
    },
    elites: {
      swift: 'SWIFT',
      armored: 'ARMORED',
      explosive: 'EXPLOSIVE',
    },
    rooms: {
      start: 'Start',
      combat: 'Combat',
      treasure: 'Treasure',
      shop: 'Shop',
      challenge: 'Challenge',
      boss: 'Boss',
    },
    weapons: {
      pulse: { name: 'Pulse Carbine', shortRole: 'Infinite · Stable cadence' },
      smg: { name: 'Viper SMG', shortRole: 'Rapid burst · Large mag' },
      shotgun: { name: 'Crypt Scatter', shortRole: 'Pellets · Heavy close punch' },
      rail: { name: 'Void Railgun', shortRole: 'Piercing · Extreme velocity' },
      plasma_blaster: { name: 'Inferno Cannon', shortRole: 'Explosive · Fiery AoE blast' },
    },
    relics: {
      healing_potion: {
        name: 'Healing Potion',
        shortRole: 'Instantly heals +3 HP',
        description: 'Restores 3 HP up to max health. Cannot be wasted while already at full HP.',
      },
      aegis_core: {
        name: 'Aegis Core',
        shortRole: 'Full shield + 2.5 s barrier',
        description: 'Refills energy shield and surrounds you with a damage-immune barrier for 2.5 s.',
      },
      immortality_totem: {
        name: 'Immortal Totem',
        shortRole: 'Auto-revives on death',
        description: 'Triggers automatically on fatal damage: revives with 50% HP, full shield, 2.2 s invulnerability, and clears nearby bullets.',
      },
      emp_pulse: {
        name: 'EMP Pulse',
        shortRole: 'Clears bullets & mortars + 2 s stun',
        description: 'Releases a room-wide EMP clearing enemy projectiles, pending mortars, and vortexes while stunning common enemies for 2 s.',
      },
    },
    upgrades: {
      multishot: {
        name: 'Multi-Shot',
        shortLabel: 'Multi',
        description: 'Splits your barrel into simultaneous fan bursts.',
        effectText: '+1 projectile per shot · -10% damage per bullet',
      },
      ricochet: {
        name: 'Ricochet Bullets',
        shortLabel: 'Ricochet',
        description: 'Projectiles bounce precisely off walls and pillars.',
        effectText: '+2 bounces on walls and pillars',
      },
      piercing: {
        name: 'Piercing Ammo',
        shortLabel: 'Pierce',
        description: 'Passes through enemies in a line with slight damage reduction per hit.',
        effectText: '+1 pierce · -25% damage after each hit',
      },
      homing: {
        name: 'Homing Bullets',
        shortLabel: 'Homing',
        description: 'Magnetic guidance curving your bullets toward the nearest target.',
        effectText: 'Stackable automatic tracking',
      },
      heavy: {
        name: 'Heavy Caliber',
        shortLabel: 'Heavy',
        description: 'Large plasma cores with high kinetic impact.',
        effectText: '+40% damage · +30% size · -15% fire rate',
      },
      overclock: {
        name: 'Overclock',
        shortLabel: 'Overclock',
        description: 'Accelerates motor core and firing actuators.',
        effectText: '+35% fire rate · +20% movement speed',
      },
      vitality: {
        name: 'Extra Container',
        shortLabel: 'Vitality',
        description: 'Reinforces quantum shielding and restores cellular integrity.',
        effectText: '+1 max heart · Heals 1 full heart',
      },
      explosive_rounds: {
        name: 'Explosive Rounds',
        shortLabel: 'Explosive',
        description: 'Hits trigger an energy shockwave that damages nearby enemies.',
        effectText: 'Area splash on hit (no self-damage)',
      },
      chain_lightning: {
        name: 'Arc Lightning',
        shortLabel: 'Arc',
        description: 'Each impact fires a volt arc that jumps to nearby enemies.',
        effectText: 'Jumps to 1–2 nearby enemies for partial damage',
      },
      cryo_rounds: {
        name: 'Cryo Rounds',
        shortLabel: 'Cryo',
        description: 'Chilled bolts that briefly slow common enemies on hit.',
        effectText: 'Slows common enemies on impact',
      },
      shield_siphon: {
        name: 'Shield Siphon',
        shortLabel: 'Siphon',
        description: 'Harvests residual energy from defeated enemies to restore shield.',
        effectText: 'Every 5 kills restores +1 shield point',
      },
    },
    synergies: {
      prism_beam_synergy: {
        name: 'Prism Beam',
        combo: 'Piercing + Ricochet',
        effect: '+25% projectile speed · Shimmering prism trail · +15% damage',
      },
      plasma_cannon_synergy: {
        name: 'Plasma Cannon',
        combo: 'Multi-Shot + Heavy Caliber',
        effect: 'Stronger knockback against common enemies and reinforced impact flash',
      },
      storm_bounce_synergy: {
        name: 'Storm Ricochet',
        combo: 'Ricochet + Chain Lightning',
        effect: 'Each bounce supercharges the bolt: +1 chain jump and +25% arc damage',
      },
      cluster_nova_synergy: {
        name: 'Cluster Nova',
        combo: 'Multi-Shot + Explosive Rounds',
        effect: 'Round explosions burst 2 extra non-recursive plasma shrapnel bolts',
      },
    },
    feedback: {
      sectorGenerated: 'Sector generated',
      roomCleared: 'Room cleared',
      reward: 'Reward unlocked!',
      bossWarden: 'Warden Alert!',
      bossPhase2: 'Phase 2 activated!',
      treasure: 'Treasure chest opened',
      shop: 'Shop terminal connected',
      stockUpdated: 'STOCK UPDATED',
      pulseCarbine: 'PULSE CARBINE',
      activeReload: 'ACTIVE RELOAD!',
      reloadJam: 'JAM!',
      shieldHit: 'SHIELD!',
      blocked: 'BLOCKED',
      maxHp: 'HEALTH FULL',
      maxShield: 'SHIELD FULL',
      missingShards: 'Insufficient shards',
      plusShield: '+1 SHIELD',
      needReload: 'Reloading...',
      healLabel: 'Restore Core',
      healSub: 'Heals 2 HP',
      shieldLabel: 'Quantum Shield',
      shieldSub: 'Adds 1 shield point',
      rerollLabel: 'Reroll Shop',
      rerollSub: 'Changes available stock',
      upgradeLabel: 'Upgrade Module',
      upgradeSub: 'Random passive upgrade',
      relicActiveSub: 'Active relic',
      relicAutoSub: 'Auto-revive on death',
      relicEquippedAlready: 'ALREADY EQUIPPED',
      relicReplacePromptFmt: '[{key}] REPLACE',
      relicReplaceTotemFmt: '[{key}] REPLACE TOTEM',
      potionHealedFmt: '+{amount} HP',
      aegisActivated: 'AEGIS BARRIER',
      aegisBlocked: 'AEGIS',
      totemAutoHint: 'TRIGGERS ON DEATH',
      totemTriggered: 'TOTEM TRIGGERED!',
      missingShardsFmt: 'MISSING {count} ◆',
      pressReload: 'PRESS R',
      bannerRoomTreasure: 'TREASURE',
      bannerRoomShop: 'SHOP',
      bannerRoomChallenge: 'CHALLENGE ROOM',
      challengeReward: 'CHALLENGE CLEARED! +10 ◆',
      shopSign: 'SHOP',
      itemObtainedTitle: 'Item Obtained!',
      continueBtn: 'Continue',
      bannerWarden: 'THE WARDEN',
      promptInteract: 'PRESS F',
      plusHp: '+1 ♥',
      plusHalfHp: '+½♥',
      bannerReward: 'REWARD',
      bannerCleared: 'CLEARED',
      pedestalUpgrade: 'UPGRADE',
      pedestalUpgradeSub: 'Choose 1 of 3',
      descent: 'DESCENDING TO NEXT FLOOR...',
      portalUsed: 'WARPED',
      floorPortalReady: 'PORTAL TO FLOOR {floor} OPENED',
      floorPortalPrompt: '[{key}] DESCEND TO FLOOR {floor}',
      bossPhaseFmt: 'PHASE {phase} ACTIVATED!',
      invulnerable: 'INVULNERABLE',
      siphonShield: '+1 SHIELD (SIPHON)',
      synergyUnlockedFmt: 'SYNERGY: {name}',
      shopGreeting: 'See anything you like?',
      weaponMaxLevel: 'MAX LEVEL',
    },
    cosmetics: {
      title: 'COSMETIC SHOP',
      subtitle: 'Spend coins earned during runs on skins and permanent starter perks',
      close: 'Close',
      coinsLabel: 'COINS',
      tabPlayerSkins: 'HERO',
      tabMonsterSkins: 'MONSTERS',
      tabPerks: 'PERKS',
      buy: 'BUY',
      equip: 'EQUIP',
      equipped: 'EQUIPPED',
      maxed: 'MAX',
      levelFmt: 'LV. {lv}/{max}',
      earnHint: 'Earn coins from shards, cleared rooms (+5), challenge rooms (+10), and bosses (+25).',
      playerSkins: {
        classic: { name: 'Classic Explorer', desc: 'Standard Crypt suit with cyan visor.' },
        crimson_knight: { name: 'Crimson Knight', desc: 'Ruby-dyed armor forged in battle.' },
        golden_ace: { name: 'Golden Ace', desc: 'Polished gilded plating with solar sheen.' },
        void_phantom: { name: 'Void Phantom', desc: 'Dimensional violet shroud from the Void.' },
        cryo_valkyrie: { name: 'Cryo Valkyrie', desc: 'Frost-tempered shell from Chamber Zero.' },
      },
      monsterSkins: {
        classic: { name: 'Classic', desc: 'Original appearance of Crypt creatures.' },
        gilded_crypt: { name: 'Gilded Crypt', desc: 'Golden aura and ancient relic plating.' },
        blood_moon: { name: 'Blood Moon', desc: 'Creatures bathed in dark crimson haze.' },
        toxic_neon: { name: 'Toxic Neon', desc: 'Bioluminescent radioactive green glow.' },
      },
      perks: {
        starter_shards: { name: 'Starter Pouch', desc: '+4 starting Shards per level on every run.' },
        starter_heart: { name: 'Base Vitality', desc: '+1 starting max Heart per level.' },
        starter_shield: { name: 'Reserve Aegis', desc: '+1 starting & max Shield per level.' },
        lucky_loot: { name: 'Lucky Loot', desc: '+15% meta-coins earned per level.' },
      },
    },
    intro: {
      presents: 'PRESENTS',
      tagline: 'SURVIVE ALL 5 FLOORS',
      skipHint: 'Press any key or click to skip',
    },
    tutorial: {
      title: 'INITIAL TRAINING',
      subtitle: 'Try the core controls before descending into the Crypt',
      skipBtn: 'Skip tutorial',
      continueBtn: 'Go to menu',
      startMenuBtn: 'Enter menu',
      dummyLabel: 'TARGET',
      reloadingLabel: 'RELOADING...',
      stepMove: 'Move around',
      stepShoot: 'Aim & shoot',
      stepDash: 'Dash (i-frames)',
      stepReload: 'Reload weapon',
      stepRelic: 'Pick up / use relic',
      tipWeaponsTitle: 'Weapons (1–5) & Upgrades (U)',
      tipWeaponsDesc: 'Winning rooms drops new weapons. Upgrade them mid-run with Shards using U.',
      tipShopTitle: 'Shop & Coins',
      tipShopDesc: 'Coins earned during runs persist so you can buy skins and starter perks.',
      tipSaveTitle: 'Auto-Save Runs',
      tipSaveDesc: 'Runs auto-save across multiple slots until death or victory. Permadeath applies!',
    },
    saves: {
      title: 'CONTINUE RUN',
      subtitle: 'Pick an active run. If you die, its slot is permanently erased.',
      close: 'Close',
      empty: 'No saved runs found.',
      playTime: 'Time played',
      startedAt: 'Started',
      roomsFmt: 'Rooms {cleared}/{total}',
      killsFmt: 'Kills: {count}',
      resume: 'RESUME',
      delete: 'DELETE',
      confirmDelete: 'DELETE?',
    },
  },
};

export function getStrings(lang: Language): I18nStrings {
  return DICTIONARY[lang] ?? DICTIONARY.es;
}

export function getLocalizedFloor(
  floor: FloorNumber,
  lang: Language
): { name: string; banner: string; subtitle: string } {
  const strings = getStrings(lang);
  return strings.floors[floor] ?? strings.floors[1];
}

export function getLocalizedRoomLabel(type: RoomType, lang: Language): string {
  const strings = getStrings(lang);
  return strings.rooms[type] ?? type;
}

export function getLocalizedWeapon(id: WeaponId, lang: Language): { name: string; shortRole: string } {
  const strings = getStrings(lang);
  return strings.weapons[id] ?? { name: id, shortRole: '' };
}

export function getLocalizedRelic(
  id: OffhandRelicId,
  lang: Language
): { name: string; shortRole: string; description: string } {
  const strings = getStrings(lang);
  return strings.relics[id] ?? { name: id, shortRole: '', description: '' };
}

export function getLocalizedUpgrade(
  id: UpgradeId,
  lang: Language
): { name: string; shortLabel: string; description: string; effectText: string } {
  const strings = getStrings(lang);
  return strings.upgrades[id] ?? { name: id, shortLabel: id, description: '', effectText: '' };
}
