# Kynara.ai — Frontend Gap Analysis & Improvement Priorities

> **Scope:** Analysis-only audit of `QuickGPT/frontend/` without modifying source code.

---

## 1. Confirmed Bugs

1. **`ThemeContext.jsx` class cleanup bug (`src/context/ThemeContext.jsx:17`):**
   - `body.classList.remove('theme-glass', 'theme-dark')` does not remove `'theme-light'`, even though `index.css` defines `body.theme-light`. Switching from light back to dark leaves `theme-light` on `<body>`.
2. **`401` on `/` does not clear React `AuthContext` state immediately (`src/api/axios.js:30`):**
   - `if (window.location.pathname !== "/") { window.location.href = "/"; }` clears `localStorage` on `401`, but if the user is already on `/`, `AuthContext` still holds the stale `user` in memory until a manual page refresh.
3. **Dynamic message timestamps (`src/pages/ChatPage.jsx:581`):**
   - Renders `new Date().toLocaleTimeString(...)` at render time rather than storing a timestamp per message, causing all historical messages to display the current clock time.

---

## 2. High-Priority Improvements

1. **Oversized monolithic `EnglishPracticePage.jsx` (2,554 lines):**
   - Combines 3D Canvas, Web Speech STT/TTS, 7 training modes, badge canvas export, vocabulary manager, and gamification in one component—hard to maintain and causes broad re-renders on every state change.
2. **Large production bundle size (`vite build` warning):**
   - `react-spline` (~2.0 MB) and `physics` (~1.9 MB) + main `index` (~2.4 MB) are bundled eagerly instead of using `React.lazy` / route-level code splitting.
3. **90+ pre-existing ESLint errors in legacy files:**
   - `Background3D.jsx` (`Math.random` during render), `AvatarPanel.jsx`, `ProjectsPage.jsx`, `EnglishPracticePage.jsx`, and `ChatPage.jsx` fail `npm run lint` (`react-hooks/purity`, `react-hooks/set-state-in-effect`, `no-unused-vars`).
4. **Native `window.alert` / `window.confirm` dialogs:**
   - `Login.jsx`, `ChatContext.jsx`, `LearningHubPage.jsx`, and `UserProfile.jsx` use blocking browser `alert()`/`confirm()` instead of accessible inline toast/modal components.

---

## 3. Medium-Priority Improvements

1. **Orphaned / unrouted pages & contexts:**
   - `AppsPage.jsx`, `AppLoader.jsx`, `CodexPage.jsx`, `GPTsPage.jsx`, `ImagesPage.jsx`, `ProjectsPage.jsx`, and `AppsContext.jsx` are not wired into `App.jsx` or `main.jsx` (dead code or incomplete features).
2. **Accessibility (`a11y`):**
   - Several icon-only buttons in `ChatPage.jsx` and `Sidebar.jsx` rely on `title` attributes rather than `aria-label`; custom clickable `<div>` elements in `Sidebar.jsx` lack keyboard `role="button"` / `onKeyDown` handlers.
3. **Responsive mobile sidebar:**
   - `Sidebar.jsx` renders inline in the flex row without a mobile drawer toggle on small viewports (`< 768px`), squeezing the main chat/hub area on narrow screens.

---

## 4. Low-Priority Improvements & Potential Risks

1. **`localStorage` cleanup on logout / history clear:**
   - `AuthContext.logout()` removes `token` and `user`, but leaves `kynara_coach_stats_v2` and `kynara_coach_pro_v1` in `localStorage` if another user logs in on the same browser.
2. **Speech API browser compatibility:**
   - `SpeechRecognition` / `webkitSpeechRecognition` is unsupported in Firefox and some mobile browsers; only shows an `alert()` fallback.
3. **Simulated streaming status in `ChatPage.jsx`:**
   - `setTimeout(() => setStatus("generating"), 2000)` fakes a status transition while waiting for non-streaming `POST /api/chat`.

---

## 5. Recommended Priorities

| Priority | Action | Impact |
| --- | --- | --- |
| **P0** | Fix `ThemeContext` `theme-light` removal & `axios.js` 401 event/state sync | Fixes broken theme toggle & stale auth state on `/` |
| **P1** | Clear `kynara_coach_*` on logout; store per-message timestamps in `ChatPage` | Prevents cross-account localStorage bleed & wrong timestamps |
| **P1** | Add `React.lazy` route splitting & fix ESLint errors in `Background3D`/`AvatarPanel`/`ChatPage` | Cuts initial JS bundle & enables strict CI lint gating |
| **P2** | Split `EnglishPracticePage.jsx` into focused hooks/subcomponents + add mobile sidebar drawer | Improves maintainability, render performance, and mobile UX |
