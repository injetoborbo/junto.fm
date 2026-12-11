import {GLTFLoader} from "https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js";

/**
 * Keep GLTFLoader's native loading pipeline.
 *
 * GLTFLoader.loadAsync resolves URLs through Three.js' LoadingManager and
 * handles GLB parsing, embedded/external resources and texture color spaces.
 * Do not fetch + parseAsync here: bypassing FileLoader/LoadingManager changes
 * the asset resolution path used by the app.
 */
export function loadGLB(url,{loader=new GLTFLoader()}={}){
  return loader.loadAsync(url);
}
