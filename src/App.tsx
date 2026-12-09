import { useEffect } from 'react';

export default function App() {
  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;
    void import('./game/gameEngine').then(({ mountGameEngine }) => {
      if (disposed) return;
      cleanup = mountGameEngine();
    });
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  return (
    <>
      <div id="game-root">
        {/* LEFT COLUMN: MAIN WORLD VIEWPORT + CHATBOX */}
        <div id="left-col">
          <div id="viewport-wrap">
            <canvas id="world-canvas" data-testid="world-canvas" />
            <canvas id="world-overlay-canvas" />

            <div id="world-hud-top">
              <div className="hud-banner">
                <span id="hud-zone-name" className="hud-zone-name">
                  Haven Capital
                </span>
                <span className="hud-zone-sep">·</span>
                <span id="hud-combat-mode" className="hud-combat-mode">
                  Safe Hub
                </span>
                <span className="hud-zone-sep">·</span>
                <span id="hud-weather" className="hud-weather">
                  ☀ Sunny
                </span>
              </div>
              <div id="hud-hover-bar" className="hud-hover-bar">
                Explore Aetherglen — click terrain, nodes, stations, or enemies
              </div>
            </div>

            <div id="world-hud-actions">
              <button
                id="btn-marketplace"
                className="icon-btn-square map-hud-btn exchange-hud-btn"
                type="button"
                tabIndex={-1}
                aria-label="Open Aetherglen Marketplace"
                title="Aetherglen Marketplace (unlocks at Combat Lv.50)"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 3v18" />
                  <path d="M5 7h14" />
                  <path d="M3 14l2-7 2 7a2 2 0 0 1-4 0z" />
                  <path d="M17 14l2-7 2 7a2 2 0 0 1-4 0z" />
                </svg>
                <span>Marketplace</span>
              </button>
              <button
                id="btn-gambits"
                className="icon-btn-square map-hud-btn"
                type="button"
                tabIndex={-1}
                aria-label="Open Tactical Gambits (G)"
                title="Tactical Gambits AI (G)"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
                <span>Gambits</span>
              </button>
              <button
                id="btn-world-map"
                className="icon-btn-square map-hud-btn"
                type="button"
                tabIndex={-1}
                aria-label="Open World Map (M)"
                title="World Map & Fog of War (M)"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
                  <line x1="8" y1="2" x2="8" y2="18" />
                  <line x1="16" y1="6" x2="16" y2="22" />
                </svg>
                <span>Map</span>
              </button>
              <button
                id="btn-zoom-out"
                className="icon-btn-square"
                type="button"
                tabIndex={-1}
                aria-label="Zoom Out (-)"
                title="Zoom Out (-)"
              >
                −
              </button>
              <button
                id="btn-zoom-reset"
                className="icon-btn-square zoom-readout-btn"
                type="button"
                tabIndex={-1}
                aria-label="Reset Camera Zoom"
                title="Reset Camera Zoom (1.0x)"
              >
                1.0x
              </button>
              <button
                id="btn-zoom-in"
                className="icon-btn-square"
                type="button"
                tabIndex={-1}
                aria-label="Zoom In (+)"
                title="Zoom In (+)"
              >
                +
              </button>
              <button
                id="btn-mute"
                className="icon-btn-square"
                type="button"
                tabIndex={-1}
                aria-label="Toggle Sound Effects (U)"
                title="Toggle Sound (U)"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              </button>
              <button
                id="btn-pause"
                className="icon-btn-square"
                type="button"
                tabIndex={-1}
                aria-label="Pause Game (P)"
                title="Pause (P)"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="6" y="4" width="4" height="16" />
                  <rect x="14" y="4" width="4" height="16" />
                </svg>
              </button>
            </div>

            <div id="aether-banner" className="aether-banner" role="status" aria-live="polite">
              <svg className="aether-tomb" width="14" height="16" viewBox="0 0 14 16" aria-hidden="true">
                <path d="M2 15V6a5 5 0 0 1 10 0v9z" fill="#475569" stroke="#fca5a5" strokeWidth="1" />
                <path d="M7 5v6M4.6 7.4h4.8" stroke="#ef4444" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              <span>Aether Zone: death loses all carried gear</span>
            </div>

            {/* CLASSIC MMORPG LEVEL-UP ACHIEVEMENT BANNER */}
            <div id="levelup-banner" className="levelup-banner" role="status" aria-live="polite">
              <div id="levelup-sparkles" className="levelup-sparkles" aria-hidden="true" />
              <div className="levelup-scroll-inner">
                <div id="levelup-icon" className="levelup-medallion" />
                <div className="levelup-copy">
                  <div id="levelup-headline" className="levelup-headline">
                    Congratulations! You have just advanced a skill level.
                  </div>
                  <div id="levelup-level" className="levelup-level">
                    Your level is now 2.
                  </div>
                  <div id="levelup-unlock" className="levelup-unlock" />
                </div>
              </div>
            </div>

            {/* VALUABLE & RARE LOOT DROP NOTIFICATIONS */}
            <div id="loot-drop-toast-stack" className="loot-drop-toast-stack" role="status" aria-live="polite" />

            {/* FTUE STARTER TUTORIAL TRACKER */}
            <div id="tutorial-card" className="tutorial-card" role="region" aria-label="Starter Guide">
              <div className="tutorial-hdr">
                <span className="tutorial-badge">STARTER GUIDE</span>
                <span id="tutorial-progress" className="tutorial-progress tabular">
                  1 / 7
                </span>
                <button id="btn-tutorial-skip" className="tutorial-skip-btn" type="button" title="Dismiss Starter Guide">
                  Skip
                </button>
              </div>
              <div id="tutorial-title" className="tutorial-title">
                1. Movement &amp; Camera
              </div>
              <div id="tutorial-instruction" className="tutorial-instruction">
                Walk with WASD or click Haven Square, AND adjust camera zoom (+ / − or mouse wheel).
              </div>
              <div id="tutorial-hint" className="tutorial-hint" />
              <div className="tutorial-bar-track">
                <div id="tutorial-bar-fill" className="tutorial-bar-fill" style={{ width: '8%' }} />
              </div>
            </div>

            {/* IN-WORLD INTERACTION MODALS */}
            <div id="modal-house" className="world-modal" role="dialog" aria-label="Player House" style={{ width: 'min(480px, 94%)', height: 'auto' }}>
              <div className="modal-header">
                <span className="modal-title">Player House</span>
                <button id="btn-close-house" className="stone-btn" type="button">Close</button>
              </div>
              <div id="modal-house-body" className="modal-scroll" />
            </div>

            <div id="modal-wardrobe" className="world-modal" role="dialog" aria-label="Outfit Wardrobe" style={{ width: 'min(620px, 94%)', height: 'min(580px, 88%)' }}>
              <div className="modal-header">
                <span className="modal-title">Outfit Wardrobe</span>
                <button id="btn-close-wardrobe" className="stone-btn" type="button">Close</button>
              </div>
              <div id="modal-wardrobe-body" className="modal-scroll" />
            </div>

            <div id="modal-station" className="world-modal" role="dialog" aria-label="Station Crafting">
              <div className="modal-header">
                <span id="modal-station-title" className="modal-title">
                  Crafting Station
                </span>
                <button id="btn-close-station" className="stone-btn" type="button">
                  Close
                </button>
              </div>
              <div id="station-autocraft-wrap" />
              <div id="modal-station-body" className="modal-scroll" />
            </div>

            <div id="modal-shop" className="world-modal" role="dialog" aria-label="Supply Merchant Stall">
              <div className="modal-header">
                <span className="modal-title">Supply Merchant Stall</span>
                <button id="btn-close-shop" className="stone-btn" type="button">
                  Close
                </button>
              </div>
              <div id="modal-shop-body" className="modal-scroll" />
            </div>

            <div id="modal-bank" className="world-modal" role="dialog" aria-label="Bank Chest">
              <div className="modal-header">
                <span id="bank-modal-title" className="modal-title">Bank Chest</span>
                <div style={{ display: 'flex', gap: '5px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <button
                    id="btn-bank-placeholders"
                    className="stone-btn"
                    type="button"
                    style={{ padding: '4px 8px', fontSize: '11px' }}
                    title="Keep empty placeholder slots when withdrawing the last item"
                  >
                    Placeholders: OFF
                  </button>
                  <button
                    id="btn-bank-clear-ph"
                    className="stone-btn"
                    type="button"
                    style={{ padding: '4px 8px', fontSize: '11px' }}
                    title="Remove all 0-qty placeholder slots"
                  >
                    Clear 0s
                  </button>
                  <button
                    id="btn-bank-withdraw-mode"
                    className="stone-btn"
                    type="button"
                    style={{ padding: '4px 8px', fontSize: '11px' }}
                    title="Click to cycle 1, 5, 10, 25, 50, 100, 1000, All. Non-stackable items are limited to free bag slots"
                  >
                    Withdraw: 1
                  </button>
                  <button
                    id="btn-bank-sort"
                    className="stone-btn"
                    type="button"
                    style={{ padding: '4px 8px', fontSize: '11px' }}
                  >
                    Sort/Stack All
                  </button>
                  <button
                    id="btn-bank-deposit-all"
                    className="stone-btn primary"
                    type="button"
                    style={{ padding: '4px 8px', fontSize: '11px' }}
                  >
                    Deposit All
                  </button>
                  <button
                    id="btn-close-bank"
                    className="stone-btn"
                    type="button"
                    style={{ padding: '4px 8px', fontSize: '11px' }}
                  >
                    Close
                  </button>
                </div>
              </div>
              <div id="bank-tabs" className="bank-tabs" />
              <div id="modal-bank-body" className="modal-scroll" />
            </div>

            <div id="modal-daycare" className="world-modal" role="dialog" aria-label="Pet Daycare Pen">
              <div className="modal-header">
                <span className="modal-title">Pet Daycare Pen &amp; Caretaker</span>
                <button id="btn-close-daycare" className="stone-btn" type="button">
                  Close
                </button>
              </div>
              <div id="modal-daycare-body" className="modal-scroll" />
            </div>

            <div id="modal-bounty" className="world-modal" role="dialog" aria-label="Bounty Board">
              <div className="modal-header">
                <span className="modal-title">Aetherglen Bounty Board</span>
                <button id="btn-close-bounty" className="stone-btn" type="button">
                  Close
                </button>
              </div>
              <div id="modal-bounty-body" className="modal-scroll" />
            </div>

            <div id="modal-inquisition" className="world-modal" role="dialog" aria-label="Haven Inquisition Broker">
              <div className="modal-header">
                <span className="modal-title">Haven Inquisition Broker</span>
                <button id="btn-close-inquisition" className="stone-btn" type="button">Close</button>
              </div>
              <div id="modal-inquisition-body" className="modal-scroll" />
            </div>

            <div id="modal-waypoint" className="world-modal" role="dialog" aria-label="Astral Waypoint Network">
              <div className="modal-header">
                <span className="modal-title">Astral Waypoint Obelisks</span>
                <button id="btn-close-waypoint" className="stone-btn" type="button">
                  Close
                </button>
              </div>
              <div id="modal-waypoint-body" className="modal-scroll" />
            </div>

            <div
              id="modal-customizer"
              className="world-modal"
              role="dialog"
              aria-label="Character & Squad Customizer"
              style={{ width: 'min(760px, 95%)', height: 'min(620px, 92%)' }}
            >
              <div className="modal-header">
                <span id="modal-customizer-title" className="modal-title">
                  Makeover Mirror &amp; Race Stylist
                </span>
                <button id="btn-close-customizer" className="stone-btn" type="button">
                  Close
                </button>
              </div>
              <div
                id="modal-customizer-body"
                className="modal-scroll"
                style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
              />
            </div>

            <div
              id="modal-npc-dialogue"
              className="world-modal"
              role="dialog"
              aria-label="Townfolk Conversation"
              style={{ width: 'min(520px, 92%)', height: 'min(276px, 82%)' }}
            >
              <div className="modal-header">
                <span id="modal-npc-title" className="modal-title">
                  Townfolk
                </span>
                <button id="btn-close-npc" className="stone-btn" type="button">
                  Close
                </button>
              </div>
              <div id="modal-npc-body" className="modal-scroll" style={{ padding: '14px' }} />
            </div>

            <div
              id="modal-skill-guide"
              className="world-modal"
              role="dialog"
              aria-label="Skill Unlock Guide"
              style={{ width: 'min(680px, 95%)', height: 'min(580px, 90%)' }}
            >
              <div className="modal-header">
                <span id="modal-skill-guide-title" className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  Skill Unlock Guide
                </span>
                <button id="btn-close-skill-guide" className="stone-btn" type="button">
                  Close
                </button>
              </div>
              <div id="skill-guide-switcher" className="sg-switcher" role="tablist" aria-label="Choose skill" />
              <div id="modal-skill-guide-body" className="modal-scroll" />
            </div>

            <div
              id="modal-gambits"
              className="world-modal"
              role="dialog"
              aria-label="Tactical Gambits Editor"
              style={{ width: 'min(760px, 95%)', height: 'min(610px, 92%)' }}
            >
              <div className="modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className="modal-title">Tactical Gambits</span>
                  <span id="gambit-unlocked-count" className="tabular" style={{ fontSize: '11px', color: '#7dd3fc', fontWeight: 700 }}>
                    6 / 60 Unlocked
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <button id="btn-open-gambit-guide" className="stone-btn" type="button" style={{ padding: '4px 10px', fontSize: '11px' }}>
                    How Gambits Work
                  </button>
                  <button id="btn-close-gambits" className="stone-btn" type="button" style={{ padding: '4px 10px', fontSize: '11px' }}>
                    Close (G)
                  </button>
                </div>
              </div>
              <div id="modal-gambits-body" className="modal-scroll" />
            </div>

            <div
              id="modal-gambit-guide"
              className="world-modal"
              role="dialog"
              aria-label="Tactical Gambit System Unlocked"
              style={{ width: 'min(640px, 94%)', height: 'min(520px, 88%)' }}
            >
              <div className="modal-header">
                <span className="modal-title">Tactical Gambit System &amp; Companion Unlocked!</span>
                <button id="btn-close-gambit-guide" className="stone-btn" type="button">
                  Close
                </button>
              </div>
              <div className="modal-scroll" style={{ padding: '14px' }}>
                <div className="gambit-guide-hero">
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#ffe175', marginBottom: '4px' }}>
                    Combat Lv. 10 Milestone: Sir Kaelen Joins Your Roster!
                  </div>
                  <div style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: 1.5 }}>
                    You have unlocked your first companion — <strong style={{ color: '#f87171' }}>Sir Kaelen (Melee Vanguard)</strong> — and the
                    <strong> Tactical Gambit System</strong>! Program conditional IF → THEN rules so your squad taunts, heals, and focuses priority targets automatically.
                  </div>
                </div>
                <div className="gambit-guide-grid">
                  <div className="gambit-guide-card">
                    <div className="gambit-guide-step">1. Priority Order (Top to Bottom)</div>
                    <p>Each companion checks their Gambit slots from #1 downward every combat tick and fires the first rule whose condition is true.</p>
                  </div>
                  <div className="gambit-guide-card">
                    <div className="gambit-guide-step">2. Condition → Action Pairs</div>
                    <p>Pair targets like <em>Ally HP &lt; 50%</em> or <em>Foe: Party Leader&apos;s Target</em> with actions like <em>Cura</em>, <em>Taunt</em>, or <em>Snipe</em>.</p>
                  </div>
                  <div className="gambit-guide-card">
                    <div className="gambit-guide-step">3. Class-Locked Companions</div>
                    <p>Your Hero can freely wield all combat styles, while each companion is locked to one combat class and weapon style (Melee, Ranged, Sorcery, Defence, Devotion) with shared accessories allowed.</p>
                  </div>
                  <div className="gambit-guide-card">
                    <div className="gambit-guide-step">4. Future Squad Milestones</div>
                    <p>Recruit up to 6 total heroes: <strong>Lv.10</strong> Sir Kaelen (Vanguard · Melee), <strong>Lv.25</strong> Lyra (Marksman · Ranged), <strong>Lv.35</strong> Veyra (Arcanist · Sorcery), <strong>Lv.50</strong> Bram (Bulwark · Defence), <strong>Lv.70</strong> Elara (Cleric · Devotion).</p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '14px' }}>
                  <button id="btn-gambit-guide-open" className="stone-btn primary" type="button">
                    Open Gambit Editor
                  </button>
                </div>
              </div>
            </div>

            <div
              id="modal-gambit-shop"
              className="world-modal"
              role="dialog"
              aria-label="Gambit Guildhall Shop"
              style={{ width: 'min(740px, 95%)', height: 'min(610px, 92%)' }}
            >
              <div className="modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className="modal-title">Gambit Guildhall Shop</span>
                  <span id="gambit-shop-gold" className="tabular currency-readout stack-qty-yellow">
                    0 Crystal Coins
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <button id="btn-back-to-gambits" className="stone-btn" type="button" style={{ padding: '4px 10px', fontSize: '11px' }}>
                    Edit Gambits
                  </button>
                  <button id="btn-close-gambit-shop" className="stone-btn" type="button" style={{ padding: '4px 10px', fontSize: '11px' }}>
                    Close
                  </button>
                </div>
              </div>
              <div id="modal-gambit-shop-body" className="modal-scroll" />
            </div>

            <div
              id="modal-worldmap"
              className="world-modal"
              role="dialog"
              aria-label="Aetherglen World Map"
              style={{ width: 'min(640px, 95%)', height: 'min(620px, 92%)' }}
            >
              <div className="modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className="modal-title">Aetherglen World Atlas</span>
                  <span id="worldmap-explored-pct" className="tabular" style={{ fontSize: '11px', color: '#86efac', fontWeight: 700 }}>
                    0% Explored
                  </span>
                </div>
                <button id="btn-close-worldmap" className="stone-btn" type="button">
                  Close (M)
                </button>
              </div>
              <div className="worldmap-wrap">
                <canvas id="worldmap-canvas" width={480} height={480} />
                <div id="worldmap-hover-info" className="worldmap-hover-info">
                  Hover or click explored regions to inspect or travel nearby
                </div>
                <div className="worldmap-legend">
                  <span><i style={{ background: '#417132' }} /> Haven Capital</span>
                  <span><i style={{ background: '#38bdf8' }} /> Outposts (Lv.20–50)</span>
                  <span><i style={{ background: '#c084fc' }} /> Frontiers (Lv.70–95+)</span>
                  <span><i style={{ background: '#facc15' }} /> Hero / Waypoints</span>
                  <span><i style={{ background: '#0c0e1a', border: '1px solid #4d598f' }} /> Unexplored Fog</span>
                </div>
              </div>
            </div>

            <div
              id="modal-marketplace"
              className="world-modal"
              role="dialog"
              aria-label="Aetherglen Marketplace"
              style={{ width: 'min(780px, 95%)', height: 'min(610px, 92%)' }}
            >
              <div className="modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className="modal-title">Aetherglen Marketplace</span>
                  <span id="market-gold-readout" className="tabular currency-readout stack-qty-yellow">
                    0 Crystal Coins
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <button id="btn-market-tick" className="stone-btn" type="button" style={{ padding: '4px 9px', fontSize: '11px' }}>
                    Refresh Trends
                  </button>
                  <button id="btn-close-marketplace" className="stone-btn" type="button" style={{ padding: '4px 9px', fontSize: '11px' }}>
                    Close
                  </button>
                </div>
              </div>
              <div id="market-tab-bar" className="market-tab-bar">
                <button className="stone-btn primary" data-mkt-tab="browse" type="button">
                  Browse &amp; Buy
                </button>
                <button className="stone-btn" data-mkt-tab="sell" type="button">
                  Sell Inventory
                </button>
                <button className="stone-btn" data-mkt-tab="orders" type="button">
                  My Orders &amp; History
                </button>
              </div>
              <div id="modal-marketplace-body" className="modal-scroll" />
            </div>
          </div>

          {/* BOTTOM-LEFT PARCHMENT CHATBOX */}
          <div id="chatbox-wrap">
            <div id="chat-log" aria-live="polite" />
            <form id="chat-compose" aria-label="Send a message">
              <input
                id="chat-input"
                type="text"
                maxLength={80}
                placeholder="Say something..."
                autoComplete="off"
                aria-label="Your message"
              />
              <button id="btn-send-chat" type="submit">
                Send
              </button>
            </form>
            <div id="chat-footer">
              <div className="chat-filters">
                <button className="chat-filter-btn active" data-filter="all" type="button">
                  All
                </button>
                <button className="chat-filter-btn" data-filter="combat" type="button">
                  Combat
                </button>
                <button className="chat-filter-btn" data-filter="skill" type="button">
                  Skilling
                </button>
                <button className="chat-filter-btn" data-filter="rare" type="button">
                  Loot &amp; Log
                </button>
              </div>
              <button id="btn-clear-chat" className="chat-filter-btn" type="button">
                Clear
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: MINIMAP + 4 ORBS + 9-TAB CONTROL PANEL */}
        <aside id="right-col">
          <button
            id="mobile-controls-toggle"
            className="mobile-controls-toggle"
            type="button"
            aria-label="Open game controls"
            aria-controls="control-panel"
            aria-expanded="false"
            title="Open game controls"
          >
            <svg className="mobile-open-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            <svg className="mobile-close-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
          <div id="minimap-panel">
            <div className="orb-slot orb-tl">
              <div className="orb-btn" title="Health Points">
                <div
                  id="orb-hp-fill"
                  className="orb-fill"
                  style={{ height: '100%', background: 'linear-gradient(180deg,#dc2626,#7f1d1d)' }}
                />
                <div className="orb-content">
                  <span id="orb-hp-val" className="tabular">
                    100
                  </span>
                </div>
              </div>
              <span className="orb-label">Health</span>
            </div>

            <div className="orb-slot orb-bl">
              <div className="orb-btn" title="Spirit Points (Warding Auras)">
                <div
                  id="orb-sp-fill"
                  className="orb-fill"
                  style={{ height: '100%', background: 'linear-gradient(180deg,#38bdf8,#1e3a8a)' }}
                />
                <div className="orb-content">
                  <span id="orb-sp-val" className="tabular">
                    50
                  </span>
                </div>
              </div>
              <span className="orb-label">Spirit</span>
            </div>

            <div className="minimap-frame">
              <canvas id="minimap-canvas" width={176} height={176} />
              <span className="compass-n">N</span>
            </div>
            <button
              id="btn-autoloot"
              className="autoloot-btn"
              type="button"
              title="Automatically pick up Coins, Stackables & Rare Gear"
            >
              Auto-Loot: OFF
            </button>

            <div className="orb-slot orb-tr">
              <button
                id="orb-run-btn"
                className="orb-btn interactive active-run"
                type="button"
                title="Toggle Run Energy"
              >
                <div
                  id="orb-run-fill"
                  className="orb-fill"
                  style={{ height: '100%', background: 'linear-gradient(180deg,#facc15,#92400e)' }}
                />
                <div className="orb-content">
                  <span id="orb-run-val" className="tabular">
                    100%
                  </span>
                </div>
              </button>
              <span className="orb-label" id="orb-run-lbl">
                Run On
              </span>
            </div>

            <div className="orb-slot orb-br">
              <button
                id="orb-fam-btn"
                className="orb-btn interactive"
                type="button"
                title="Trigger Familiar Special"
              >
                <div
                  id="orb-fam-fill"
                  className="orb-fill"
                  style={{ height: '100%', background: 'linear-gradient(180deg,#a855f7,#4c1d95)' }}
                />
                <div className="orb-content">
                  <span id="orb-fam-val" className="tabular">
                    100%
                  </span>
                </div>
              </button>
              <span className="orb-label">Familiar</span>
            </div>
          </div>

          <div id="control-panel">
            <div id="tab-bar" role="tablist" aria-label="RPG Control Panels">
              <div className="tab-row tab-row-5">
                <button
                  className="tab-btn active"
                  data-tab="combat"
                  type="button"
                  role="tab"
                  aria-selected="true"
                  aria-label="Combat Style"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14.5 17.5L3 6V3h3l11.5 11.5" />
                    <path d="M13 19l6-6" />
                    <path d="M16 16l4 4" />
                    <path d="M19 21l2-2" />
                  </svg>
                  <span>Combat</span>
                </button>
                <button
                  className="tab-btn"
                  data-tab="skills"
                  type="button"
                  role="tab"
                  aria-selected="false"
                  aria-label="Skills"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                  </svg>
                  <span>Skills</span>
                </button>
                <button
                  className="tab-btn"
                  data-tab="squad"
                  type="button"
                  role="tab"
                  aria-selected="false"
                  aria-label="Squad Roster"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                  <span>Squad</span>
                </button>
                <button
                  className="tab-btn"
                  data-tab="inventory"
                  type="button"
                  role="tab"
                  aria-selected="false"
                  aria-label="Inventory"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                    <line x1="3" y1="6" x2="21" y2="6" />
                    <path d="M16 10a4 4 0 0 1-8 0" />
                  </svg>
                  <span>Bag</span>
                </button>
                <button
                  className="tab-btn"
                  data-tab="equipment"
                  type="button"
                  role="tab"
                  aria-selected="false"
                  aria-label="Equipment"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  <span>Gear</span>
                </button>
              </div>
              <div className="tab-row tab-row-4">
                <button
                  className="tab-btn"
                  data-tab="devotion"
                  type="button"
                  role="tab"
                  aria-selected="false"
                  aria-label="Devotion Auras"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                  <span>Devotion</span>
                </button>
                <button
                  className="tab-btn"
                  data-tab="pets"
                  type="button"
                  role="tab"
                  aria-selected="false"
                  aria-label="Pets and Familiars"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="4" r="2" />
                    <circle cx="18" cy="8" r="2" />
                    <circle cx="4" cy="8" r="2" />
                    <path d="M12 12c-3.5 0-6 2.5-6 5.5 0 1.5 1.5 2.5 6 2.5s6-1 6-2.5c0-3-2.5-5.5-6-5.5z" />
                  </svg>
                  <span>Pets</span>
                </button>
                <button
                  className="tab-btn"
                  data-tab="log"
                  type="button"
                  role="tab"
                  aria-selected="false"
                  aria-label="Collection Log"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <path d="M3 9h18" />
                    <path d="M9 21V9" />
                  </svg>
                  <span>Log</span>
                </button>
                <button
                  className="tab-btn"
                  data-tab="settings"
                  type="button"
                  role="tab"
                  aria-selected="false"
                  aria-label="Settings and Save"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                  </svg>
                  <span>Save</span>
                </button>
              </div>
            </div>
            <div id="tab-content" />
          </div>
        </aside>
      </div>

      <div id="cursor-tooltip" />
      <div id="item-tooltip" />
      <div id="world-ctx-menu" role="menu" />
      <div id="tutorial-pointer" className="tutorial-pointer" aria-hidden="true">
        <span id="tutorial-pointer-label" className="tutorial-pointer-label" />
        <span className="tutorial-pointer-arrow">▼</span>
      </div>

      {/* TITLE OVERLAY */}
      <div id="title-overlay" className="screen-overlay" role="dialog" aria-label="Title Screen">
        <div className="crest-card">
          <svg width="72" height="72" viewBox="0 0 64 64" aria-hidden="true" style={{ margin: '0 auto' }}>
            <polygon points="32,4 58,16 54,44 32,60 10,44 6,16" fill="#2b2118" stroke="#ecc468" strokeWidth="2.5" />
            <path d="M32 13 L39 32 L32 51 L25 32 Z" fill="#c93838" stroke="#f5dfa0" strokeWidth="1.5" />
            <path d="M18 24 L46 24 L42 30 L22 30 Z" fill="#c99b42" stroke="#1d1814" strokeWidth="1.5" />
            <circle cx="32" cy="27" r="4" fill="#38bdf8" stroke="#fff" strokeWidth="1" />
          </svg>
          <h1 className="crest-title">Masters of Kolgarth</h1>
          <p className="crest-sub">
            Gather, forge, tame familiars, command a tactical squad, and challenge the Crimson Sovereign in a chibi anime fantasy realm.
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button id="btn-start-game" className="cta-primary" data-start="true" type="button">
              Begin Your Adventure
            </button>
          </div>
          <div className="controls-hint">
            Click / WASD Move · G Gambits · M World Atlas · Wheel/+/- Zoom · 1–5 Tabs · Space Special · Right-Click Menu · P Pause
          </div>
          <a className="privacy-policy-link" href={`${import.meta.env.BASE_URL}privacy-policy.html`}>
            Privacy Policy
          </a>
        </div>
      </div>

      {/* PAUSE OVERLAY */}
      <div id="pause-overlay" className="screen-overlay" role="dialog" aria-label="Game Paused">
        <div className="crest-card">
          <h2 className="crest-title" style={{ fontSize: '22px' }}>
            Adventure Paused
          </h2>
          <p className="crest-sub" id="pause-stats">
            World ticks are frozen while paused.
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button id="btn-resume-game" className="cta-primary" type="button">
              Resume
            </button>
            <button id="btn-pause-save" className="stone-btn" type="button" style={{ padding: '10px 16px' }}>
              Save Progress
            </button>
            <button id="btn-pause-title" className="stone-btn" type="button" style={{ padding: '10px 16px' }}>
              Title Screen
            </button>
          </div>
        </div>
      </div>

      {/* DEFEAT / RESPAWN OVERLAY */}
      <div id="gameover-overlay" className="screen-overlay" role="dialog" aria-label="Fallen in Battle">
        <div className="crest-card">
          <h2 className="crest-title" style={{ fontSize: '22px', color: '#f87171' }}>
            Fallen in Battle
          </h2>
          <p className="crest-sub" id="gameover-stats">
            Your squad retreated from danger. Recover at Haven Meadow Sanctuary with your skills and possessions intact.
          </p>
          <button id="btn-respawn" className="cta-primary" data-start="true" type="button">
            Respawn at Haven Meadow
          </button>
        </div>
      </div>
    </>
  );
}
