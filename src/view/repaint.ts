import { Matrix4, type Camera } from 'three'

/** Keep sampling controls, but submit no GPU commands on settled paused frames. */
export class Repaint {
  private transform = new Matrix4()
  private projection = new Matrix4()
  private id = -1
  private cells = -1
  private minute = -1
  test(c: Camera, loaded: number, time: number, force: boolean) {
    if (
      !force &&
      this.cells === loaded &&
      this.minute === time &&
      this.id === c.id &&
      this.transform.equals(c.matrixWorld) &&
      this.projection.equals(c.projectionMatrix)
    )
      return false
    this.transform.copy(c.matrixWorld)
    this.projection.copy(c.projectionMatrix)
    this.id = c.id
    this.cells = loaded
    this.minute = time
    return true
  }
}
