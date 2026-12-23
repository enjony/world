import * as T from "three";
// Campus 3D map affine transform at z19, expressed in pixels per scene metre.
export function capture(renderer: T.WebGLRenderer, scene: T.Scene, sky: T.Object3D) {
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 8000);
  camera.position.set(2000, 2600, 2100);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.matrixAutoUpdate = false;
  const target = new T.WebGLRenderTarget(1024, 1024, { colorSpace: T.SRGBColorSpace });
  const image = document.createElement("canvas");
  image.width = image.height = 1024;
  const ctx = image.getContext("2d")!;
  const pixels = new Uint8Array(1024 * 1024 * 4);
  const frame = ctx.createImageData(1024, 1024);
  const projection = new T.Matrix4();
  const a = (4 * 66333.42591941124) / 99100,
    b = (-4 * 72016.22133340154) / 110600;
  const c = (4 * 39511.103516287694) / 99100,
    d = (4 * 43416.041235740784) / 110600;
  const lng = 118.31119366,
    lat = 24.60570749;
  const u = 4 * (72016.22133340154 * lat + 66333.42591941124 * lng + 18232624.080229614);
  const v = 4 * (-43416.041235740784 * lat + 39511.103516287694 * lng + 12474856.313347109);
  return (x: number, y: number) => {
    const k = 1 / 512;
    projection.set(
      a * k,
      0,
      b * k,
      (u + 85 * a - 65 * b - 256 * x - 512) * k,
      -c * k,
      3 * k,
      -d * k,
      -(v + 85 * c - 65 * d + 3 * 16 - 256 * y - 512) * k,
      -0.00018,
      -0.00027,
      -0.00018,
      0,
      0,
      0,
      0,
      1,
    );
    camera.projectionMatrix.multiplyMatrices(projection, camera.matrixWorld);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const fog = scene.fog;
    scene.fog = null;
    sky.visible = false;
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, 1024, 1024, pixels);
      for (let j = 0; j < 1024; j++)
        frame.data.set(pixels.subarray(j * 4096, (j + 1) * 4096), (1023 - j) * 4096);
      ctx.putImageData(frame, 0, 0);
      return image.toDataURL();
    } finally {
      renderer.setRenderTarget(null);
      scene.fog = fog;
      sky.visible = true;
    }
  };
}
