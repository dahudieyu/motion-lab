export class FrameLoop {
  private lastTime = 0
  private rafId = 0
  private paceTimerId = 0
  private disposed = true
  private readonly render: (dt: number) => void
  private readonly isSoftwareRenderer: boolean

  constructor(render: (dt: number) => void, isSoftwareRenderer: boolean) {
    this.render = render
    this.isSoftwareRenderer = isSoftwareRenderer
  }

  start(): void {
    if (!this.disposed) return
    this.disposed = false
    this.lastTime = performance.now()
    this.rafId = requestAnimationFrame(this.loop)
  }

  stop(): void {
    this.disposed = true
    cancelAnimationFrame(this.rafId)
    window.clearTimeout(this.paceTimerId)
  }

  private readonly loop = (now: number): void => {
    if (this.disposed) return

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000))
    this.lastTime = now
    this.render(dt)

    if (this.disposed) return

    if (this.isSoftwareRenderer) {
      this.paceTimerId = window.setTimeout(() => {
        if (!this.disposed) {
          this.lastTime = performance.now() - 40
          this.rafId = requestAnimationFrame(this.loop)
        }
      }, 90)
    } else {
      this.rafId = requestAnimationFrame(this.loop)
    }
  }
}
