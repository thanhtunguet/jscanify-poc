declare module 'jscanify/client' {
  export default class Jscanify {
    extractPaper(image: HTMLImageElement | HTMLCanvasElement, width: number, height: number): HTMLCanvasElement
    highlightPaper(image: HTMLImageElement | HTMLCanvasElement, color?: string, thickness?: number): HTMLCanvasElement
  }
}
