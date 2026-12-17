
/* Mascote exclusivamente GLB; nenhum personagem CSS alternativo. */
(async()=>{
  const stage=document.querySelector("#jfMiniDj .jf-dj-stage");
  if(!stage)return;
  // O palco não é exibido no hall. Adia Three.js e o GLB principal até
  // entrar na sala, acelerando o primeiro acesso sem alterar o modelo.
  if(!document.body.classList.contains("jf-in-room")){
    await new Promise(resolve=>{
      const observer=new MutationObserver(()=>{
        if(!document.body.classList.contains("jf-in-room"))return;
        observer.disconnect();resolve();
      });
      observer.observe(document.body,{attributes:true,attributeFilter:["class"]});
    });
  }
  try{
    await import("/asset-cache.js");
    const {loadGLB}=await import("/glb-loader.js?v=native-gltf-restore-20261211");
    const THREE = await import("https://esm.sh/three@0.170.0");
    const { GLTFLoader } = await import("https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js");
    const scene=new THREE.Scene();
    const camera=new THREE.PerspectiveCamera(32,1,.01,100);
    camera.position.set(0,1.1,4.5);
    const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
    // Reduz uso de GPU no celular; desktop mantém a nitidez anterior.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,window.matchMedia("(max-width:760px)").matches?1:1.5));
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000,0);
    renderer.domElement.className="jf-glb-canvas";
    renderer.domElement.setAttribute("aria-label","Mascote 3D do miniplayer");
    stage.appendChild(renderer.domElement);
    window.dispatchEvent(new Event("jf-player-stage-ready"));
    scene.add(new THREE.HemisphereLight(0xffffff,0x51406b,2.2));
    const key=new THREE.DirectionalLight(0xffffff,2.4);key.position.set(3,5,4);scene.add(key);
    const rim=new THREE.DirectionalLight(0x9deaff,1.1);rim.position.set(-4,2,-3);scene.add(rim);
    const root=new THREE.Group();scene.add(root);
    // Modelo independente do miniplayer. A pista, os participantes e o guarda-roupa
    // continuam usando /macaco.glb. Fallback apenas enquanto o novo GLB não foi copiado.
    const djModelPath="/meshypint-player.glb";
    async function loadDjModel(loader){
      return loadGLB(djModelPath,{loader});
    }
    const gltf=await loadDjModel(new GLTFLoader()).catch(async error=>{
      console.warn("Miniplayer: falha no GLB do mascote; tentando o macaco original.",error);
      return loadGLB("/macaco.glb");
    });
    const model=gltf.scene;
    root.add(model);
    // O GLB novo não tem rig: exibir a pose que já veio modelada,
    // sem reaplicar o FBX antigo de sentado.
    const box=new THREE.Box3().setFromObject(model);
    const size=box.getSize(new THREE.Vector3());
    const center=box.getCenter(new THREE.Vector3());
    const maxDim=Math.max(size.x,size.y,size.z)||1;
    const modelScale=1.88/maxDim;
    model.scale.setScalar(modelScale);
    model.position.copy(center).multiplyScalar(-modelScale);
    // O novo GLB inclui a mesa de DJ na parte inferior. Subir o conjunto
    // sem mudar modelScale para a mesa não ser cortada pelo rodapé do player.
    model.position.y+=.08;
    // O modelo padrão já está no palco. Skins adicionais só são carregadas
    // quando o dono ativa o traje correspondente, sem atrasar o macaco padrão.
    let patriot=null;
    const patriotRoot=new THREE.Group();root.add(patriotRoot);
    let patriotLoadPromise=null;
    function ensurePatriotLoaded(){
      if(patriotLoadPromise)return patriotLoadPromise;
      patriotLoadPromise=(async()=>{
    // Skin completa gerada no Meshy: substitui a armadura geométrica antiga.
    const patriotGltf=await loadGLB("/patrianocape_pose_heroica_final.glb").catch(error=>{
      console.warn("Skin Capitão Pátria indisponível; mantendo macaco padrão.",error);
      return null;
    });
    patriot=patriotGltf?.scene||null;
    if(patriot){
      patriotRoot.add(patriot);
      const pb=new THREE.Box3().setFromObject(patriot);
      const pc=pb.getCenter(new THREE.Vector3());
      const ps=pb.getSize(new THREE.Vector3());
      // Enquadramento próprio da skin: centralizar com a escala aplicada.
      // Altura com margem evita cortar cabeça e botas no mini player.
      const patriotScale=1.86/(Math.max(ps.x,ps.y,ps.z)||1);
      patriot.scale.setScalar(patriotScale);
      patriot.position.copy(pc).multiplyScalar(-patriotScale);
      // Capa Meshy separada do esqueleto, presa ao mesmo grupo do personagem.
      // Se o arquivo ainda não estiver em public/, mantém o personagem normal.
      // Capa independente: normalizada e encaixada atrás dos ombros.
      // O GLB Meshy tem altura ~1.90; o mascote é normalizado para 1.86.
      const capeAsset="/Meshy_AI_Crimson_Champion_Cape_1018025832_texture.glb";
      let capeMount=null;
      try{
        const capeGltf=await loadGLB(capeAsset);
        const cape=capeGltf.scene;
        const capeBox=new THREE.Box3().setFromObject(cape);
        const capeSize=capeBox.getSize(new THREE.Vector3());
        const capeCenter=capeBox.getCenter(new THREE.Vector3());
        // Encaixe em unidades do player (já normalizadas), sem depender
        // da escala bruta exportada pelo Meshy.
        const capeScale=1.32/Math.max(capeSize.y,.001);
        cape.scale.setScalar(capeScale);
        cape.position.copy(capeCenter).multiplyScalar(-capeScale);
        capeMount=new THREE.Group();
        capeMount.name="jfPatriotCapeMount";
        // Capa abaixada para encaixar no ombro, mas mantida afastada das pernas.
        capeMount.position.set(0,-.12,-.56);
        capeMount.rotation.x=.08;
        cape.traverse(part=>{
          if(part.isMesh){
            part.frustumCulled=false;
            part.material.side=THREE.DoubleSide;
            part.castShadow=false;
            part.receiveShadow=false;
          }
        });
        capeMount.add(cape);
        patriotRoot.add(capeMount);
        console.info("Junto.fm: capa 3D carregada",{arquivo:capeAsset,escala:capeScale,tamanho:capeSize.toArray()});
      }catch(error){
        console.warn("Junto.fm: CAPA NÃO CARREGOU. Verifique se o arquivo GLB está dentro da pasta public/ com o nome exato.",capeAsset,error);
      }

      // A pose dos braços e mãos já está salva no GLB novo do AccuRIG.
      // Ajustar apenas os ossos das pernas e dos pés, sem tocar nos braços.
      const rigBones=new Map();
      const boneKey=name=>name.toLowerCase().replace(/[^a-z0-9]/g,"");
      patriot.traverse(object=>{
        if(object.isBone)rigBones.set(boneKey(object.name),object);
      });
      // Usa um eixo em coordenadas mundiais, convertido para o espaço
      // do osso pai. Assim a rotação funciona mesmo com o rig importado
      // do AccuRIG e com a orientação própria de cada osso.
      const rotateRigBone=(name,worldAxis,radians)=>{
        const bone=rigBones.get(boneKey(name));
        if(!bone)return false;
        bone.updateWorldMatrix(true,false);
        const parentWorldQ=new THREE.Quaternion();
        bone.parent.getWorldQuaternion(parentWorldQ);
        const parentAxis=worldAxis.clone().applyQuaternion(parentWorldQ.invert()).normalize();
        bone.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(parentAxis,radians));
        bone.updateMatrixWorld(true);
        return true;
      };
      const upWorld=new THREE.Vector3(0,0,1);
      const footPitchWorld=new THREE.Vector3(1,0,0);
      const footPoseResult={
        leftLeg:rotateRigBone("CC_Base_L_Thigh",upWorld,-.045),
        rightLeg:rotateRigBone("CC_Base_R_Thigh",upWorld,.045),
        leftFoot:rotateRigBone("CC_Base_L_Foot",footPitchWorld,.32),
        rightFoot:rotateRigBone("CC_Base_R_Foot",footPitchWorld,.32),
        // Descer suavemente ambos os braços, preservando a rotação
        // dos pulsos e a abertura das palmas já gravadas no GLB.
        leftArm:rotateRigBone("CC_Base_L_Upperarm",upWorld,-.17),
        rightArm:rotateRigBone("CC_Base_R_Upperarm",upWorld,.17)
      };
      console.info("Junto.fm: pose de levitacao AccuRIG",footPoseResult,
        "ossos reconhecidos:",rigBones.size);
      if(Object.values(footPoseResult).some(found=>!found)){
        console.warn("Junto.fm: um ou mais ossos de pés/pernas não foram encontrados no GLB.");
      }

      // Pontos pequenos apenas nas pupilas: sem halos grandes ou luz no rosto.
      const pupilGlowMaterial=new THREE.MeshBasicMaterial({
        color:0xff3030,transparent:true,opacity:.88,
        blending:THREE.AdditiveBlending,depthWrite:false,depthTest:true
      });
      for(const sign of [-1,1]){
        const pupil=new THREE.Mesh(new THREE.SphereGeometry(.012,16,12),pupilGlowMaterial);
        pupil.scale.set(1,1,.45);
        pupil.position.set(sign*.135,.52,.42);
        patriotRoot.add(pupil);
      }
    }
        updateAdminCostume();
      })().catch(error=>console.warn("Skin alternativa indisponível:",error));
      return patriotLoadPromise;
    }
    function updateAdminCostume(){
      const requested=Boolean(document.getElementById("jfMiniDj")?.classList.contains("jf-homelander"));
      if(requested&&!patriot&&!patriotLoadPromise)void ensurePatriotLoaded();
      const enabled=requested&&Boolean(patriot);
      model.visible=!enabled;
      patriotRoot.visible=enabled;
    }
    window.addEventListener("jf-admin-skin-changed",updateAdminCostume);
    new MutationObserver(updateAdminCostume).observe(document.getElementById("jfMiniDj"),{attributes:true,attributeFilter:["class"]});
    updateAdminCostume();
    camera.position.set(0,.12,3.65);
    camera.lookAt(0,0,0);
    // Orientação leve de três quartos; movimentos suaves de groove sem rig embutido.
    root.rotation.y=-.16;
    stage.classList.add("jf-glb-ready");

    const resize=()=>{
      const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
      renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
    };
    resize();
    if("ResizeObserver" in window)new ResizeObserver(resize).observe(stage);else window.addEventListener("resize",resize);
    const clock=new THREE.Clock();
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frameDelay=window.matchMedia("(max-width:760px)").matches?42:28;
    let lastFrame=0;
    const animate=(now=performance.now())=>{
      requestAnimationFrame(animate);
      // Não ocupar a GPU na home nem quando o navegador está em segundo plano.
      if(document.hidden||!document.body.classList.contains("jf-in-room"))return;
      if(now-lastFrame<frameDelay)return;
      lastFrame=now;
      const t=clock.getElapsedTime();
      if(!reduced){root.rotation.y=-.16+Math.sin(t*1.15)*.09;root.position.y=patriotRoot.visible ? .005+Math.sin(t*1.35)*.045 : Math.sin(t*2.1)*.035;root.rotation.z=Math.sin(t*1.7)*.018;}
      renderer.render(scene,camera);
    };
    animate();
  }catch(error){console.error("Junto.fm: falha ao carregar o modelo 3D do DJ.",error);const mini=document.querySelector("#jfMiniDj");if(mini)mini.hidden=true;}
})();
