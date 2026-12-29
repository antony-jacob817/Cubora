import { OpenCVLoader } from './opencvLoader';

export type CubeColor = 'W' | 'Y' | 'G' | 'B' | 'R' | 'O' | 'UNKNOWN';

export interface CompleteCubeState {
  F: CubeColor[];
  R: CubeColor[];
  B: CubeColor[];
  L: CubeColor[];
  U: CubeColor[];
  D: CubeColor[];
}

export interface GridSample {
  x: number; // Percent coordinates relative to frame grid boundary [0, 1]
  y: number;
}

export class ColorDetector {
  private static extractionCanvas: HTMLCanvasElement | null = null;

  /**
   * Processes a video snapshot frame, maps HSV blocks, equalizes ambient exposure values, 
   * and classifies colors for the 3x3 puzzle face matrix using robust Hue bounds.
   */
  static async processVideoFrame(
    videoElement: HTMLVideoElement,
    gridPoints: GridSample[]
  ): Promise<CubeColor[]> {
    await OpenCVLoader.load();
    const cv = (window as any).cv;

    // 1. Capture stream frame vector geometry (Cropped to HUD Center Box)
    const vWidth = videoElement.videoWidth;
    const vHeight = videoElement.videoHeight;
    if (vWidth <= 0 || vHeight <= 0) {
      return Array(gridPoints.length).fill('UNKNOWN');
    }

    const cropSize = Math.floor(Math.min(vWidth, vHeight) * 0.65);
    if (cropSize < 16) {
      return Array(gridPoints.length).fill('UNKNOWN');
    }
    const startX = Math.floor((vWidth - cropSize) / 2);
    const startY = Math.floor((vHeight - cropSize) / 2);

    // Reuse module-level offscreen extraction canvas to avoid DOM churn at 12-15 Hz
    if (!this.extractionCanvas) {
      this.extractionCanvas = document.createElement('canvas');
    }
    const canvas = this.extractionCanvas;
    if (canvas.width !== cropSize || canvas.height !== cropSize) {
      canvas.width = cropSize;
      canvas.height = cropSize;
    }
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Could not instantiate extraction context allocation.');
    
    // Extract ONLY the center square
    ctx.drawImage(
      videoElement, 
      startX, startY, cropSize, cropSize, 
      0, 0, cropSize, cropSize            
    );

    let src: any = null;
    let dst: any = null;
    let hsvPlanes: any = null;
    let p0: any = null;
    let p1: any = null;
    let p2: any = null;

    try {
      src = cv.imread(canvas);
      dst = new cv.Mat();

      // 2. Normalize Lighting (Convert to HSV)
      cv.cvtColor(src, dst, cv.COLOR_RGBA2RGB);
      cv.cvtColor(dst, dst, cv.COLOR_RGB2HSV);

      hsvPlanes = new cv.MatVector();
      cv.split(dst, hsvPlanes);
      
      p0 = hsvPlanes.get(0); // Hue (Color type)
      p1 = hsvPlanes.get(1); // Saturation (Vibrancy)
      p2 = hsvPlanes.get(2); // Value (Brightness)

      // Equalize the V (Value/Brightness) layer channel matrix to fix bad room lighting
      cv.equalizeHist(p2, p2);
      cv.merge(hsvPlanes, dst);

      const detectedColors: CubeColor[] = [];
      const width = canvas.width; 
      const height = canvas.height; 

      // 3. Coordinate mapping over the 3x3 processing block
      for (const point of gridPoints) {
        const pixelX = Math.max(0, Math.min(width - 7, Math.floor(point.x * width) - 3));
        const pixelY = Math.max(0, Math.min(height - 7, Math.floor(point.y * height) - 3));

        let roi: any = null;
        try {
          roi = dst.roi(new cv.Rect(pixelX, pixelY, 7, 7));
          const meanColor = cv.mean(roi); // Returns [H, S, V, A]
          detectedColors.push(this.classifyHSV(meanColor[0], meanColor[1], meanColor[2]));
        } finally {
          if (roi) roi.delete();
        }
      }

      return detectedColors;
    } finally {
      // Deterministic WebAssembly heap cleanup even if an OpenCV operation throws
      if (p0) p0.delete();
      if (p1) p1.delete();
      if (p2) p2.delete();
      if (hsvPlanes) hsvPlanes.delete();
      if (dst) dst.delete();
      if (src) src.delete();
    }
  }

  /**
   * Translates OpenCV HSV boundaries down into discrete sticker outputs.
   * OpenCV Hue is mapped between [0, 180]. Saturation/Value are [0, 255].
   */
  private static classifyHSV(h: number, s: number, v: number): CubeColor {
    // White detection: Low saturation, relatively high brightness
    if (s < 60 && v > 100) return 'W';

    // Black/Dark noise safety catch (edge cases inside the cube mechanisms)
    if (v < 40) return 'W';

    // Red vs Orange Boundary: The trickiest part of CV color mapping.
    // Red wraps around the 0 and 180 marks on the OpenCV Hue wheel.
    if (h >= 0 && h <= 12) {
      // If the hue is in the ambiguous zone, we use brightness/vibrancy to decide.
      // Orange reflects much more light (higher V) and is intensely saturated.
      if (h > 7 && v > 160 && s > 150) return 'O';
      return 'R'; // Otherwise, it's dark enough to be Red
    }
    
    // Solid Orange zone
    if (h > 12 && h <= 25) return 'O';
    
    // Solid Yellow zone
    if (h > 25 && h <= 45) return 'Y';
    
    // Solid Green zone (Broadened to catch both pale and deep greens safely)
    if (h > 45 && h <= 85) return 'G';
    
    // Solid Blue zone
    if (h > 85 && h <= 140) return 'B';
    
    // Solid Red zone (Wrapping around the top of the color wheel)
    if (h > 140 && h <= 180) return 'R';

    return 'W';
  }
}