export function pearlMesh(T,buffer,side){
 const bytes=new DataView(buffer),jsonEnd=20+bytes.getUint32(12,true);
 const asset=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonEnd-20)));
 const primitive=asset.meshes[0].primitives[0],geometry=new T.BufferGeometry();
 function attribute(index){
  const a=asset.accessors[index],view=asset.bufferViews[a.bufferView];
  const width={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[a.type],Type={5121:Uint8Array,5123:Uint16Array,5126:Float32Array}[a.componentType];
  return new T.BufferAttribute(new Type(buffer,jsonEnd+8+(view.byteOffset||0)+(a.byteOffset||0),a.count*width),width);
 }
 for(const [standard,three] of Object.entries({POSITION:'position',NORMAL:'normal',JOINTS_0:'skinIndex',WEIGHTS_0:'skinWeight'})){
  geometry.setAttribute(three,attribute(primitive.attributes[standard]));
 }
 geometry.setIndex(attribute(primitive.indices));
 const skin=asset.skins[0],inverse=attribute(skin.inverseBindMatrices).array;
 const bones=skin.joints.map(id=>{const bone=new T.Bone();bone.name=asset.nodes[id].name;bone.matrixAutoUpdate=false;return bone});
 const material=new T.MeshStandardMaterial({color:0xe4e5e1,roughness:.48,metalness:0,transparent:true,opacity:.57,depthWrite:false});
 const mesh=new T.SkinnedMesh(geometry,material);
 mesh.name='Mano perla '+side;mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=2;
 mesh.add(...bones);mesh.bind(new T.Skeleton(bones,bones.map((_,i)=>new T.Matrix4().fromArray(inverse,16*i))),new T.Matrix4());
 return mesh;
}
export function trackedHands(T,world){
 const models=new Map(),abort=new AbortController();
 const group=new T.Group();world.add(group);group.add(new T.HemisphereLight(0xffffff,0x8b817b,1.9));
 for(const [x,y,z,intensity] of [[-2,3,3,2.2],[2,1,-1,2.4]]){
  const light=new T.DirectionalLight(0xfffaf2,intensity);light.position.set(x,y,z);group.add(light);
 }
 async function load(side,file){
  const url=new URL('/recorridos/visor/'+file,location.origin);
  for(let attempt=0;attempt<2&&!abort.signal.aborted;attempt++){
   try{
    const response=await fetch(url,{signal:abort.signal});
    if(!response.ok)throw Error('HTTP '+response.status);
    const data=await response.arrayBuffer();if(abort.signal.aborted)return;
    const mesh=pearlMesh(T,data,side);models.set(side,mesh);group.add(mesh);return;
   }catch(error){if(attempt===1&&!abort.signal.aborted)console.warn('Mano '+side,error)}
  }
 }
 load('left','perla-izquierda.glb');load('right','perla-derecha.glb');
 function update(frame,space,sources){
  for(const mesh of models.values())mesh.visible=false;
  if(!frame.getJointPose)return;
  for(const source of sources){
   const mesh=models.get(source.handedness);if(!source.hand||!mesh)continue;
   let tracked=true;
   for(const bone of mesh.skeleton.bones){
    const joint=source.hand.get(bone.name),pose=joint&&frame.getJointPose(joint,space);
    if(!pose?.transform.matrix){tracked=false;break}
    bone.matrix.fromArray(pose.transform.matrix);bone.matrixWorldNeedsUpdate=true;
   }
   mesh.visible=tracked;
  }
 }
 update.dispose=()=>{abort.abort();group.removeFromParent();for(const mesh of models.values()){mesh.geometry.dispose();mesh.material.dispose();mesh.skeleton.dispose()}};
 return update;
}
