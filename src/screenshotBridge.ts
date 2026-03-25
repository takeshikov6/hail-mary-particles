// Shared reference so App.tsx keyboard handler can trigger the screenshot
// set inside SceneCanvas's ScreenshotBridge Three.js component
export const screenshotBridge = { fn: null as (() => void) | null }
