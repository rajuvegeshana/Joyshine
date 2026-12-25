three.js 0.188.0 (MIT, see LICENSE), used only by assets/js/hero3d.js.

three.module.min.js is the library trimmed to the classes the hero uses, which
makes it about a third of the full download. If hero3d.js starts using another
THREE class, it must be added here or it will be undefined. To remake it:

  npm pack three@0.188.0 && tar xzf three-0.188.0.tgz
  echo "export { ACESFilmicToneMapping,BoxGeometry,BufferGeometry,CanvasTexture,CatmullRomCurve3,CircleGeometry,Color,CylinderGeometry,DirectionalLight,DoubleSide,ExtrudeGeometry,Float32BufferAttribute,Group,LatheGeometry,Mesh,MeshBasicMaterial,MeshPhysicalMaterial,MeshStandardMaterial,PCFShadowMap,PMREMGenerator,Path,PerspectiveCamera,Plane,PlaneGeometry,PointLight,SRGBColorSpace,Scene,ShadowMaterial,Shape,SphereGeometry,TorusGeometry,TubeGeometry,Vector2,Vector3,WebGLRenderer } from './package/build/three.module.js';" > entry.js
  npx esbuild entry.js --bundle --minify --format=esm --legal-comments=eof --outfile=three.module.min.js
