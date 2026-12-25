import * as T from 'three'

// Expand unit primitives once per district rebuild. Thousands of tiny
// instances otherwise repeat setup in both the shadow and colour passes.
export function staticGeometry(instances){
 const {position,normal}=instances.geometry.attributes
 const index=instances.geometry.index.array,n=position.count
 const vertices=n*instances.count
 const positions=new Float32Array(3*vertices),normals=new Float32Array(3*vertices),colors=new Float32Array(3*vertices)
 const indices=new (vertices<65536?Uint16Array:Uint32Array)(index.length*instances.count)
 const transform=new T.Matrix4(),direction=new T.Matrix3(),v=new T.Vector3(),color=new T.Color()
 for(let i=0;i<instances.count;i++){
  instances.getMatrixAt(i,transform)
  instances.getColorAt(i,color)
  direction.getNormalMatrix(transform)
  for(let j=0;j<n;j++){
   const offset=(i*n+j)*3
   v.fromBufferAttribute(position,j).applyMatrix4(transform).toArray(positions,offset)
   v.fromBufferAttribute(normal,j).applyNormalMatrix(direction).toArray(normals,offset)
   color.toArray(colors,offset)
  }
  for(let j=0;j<index.length;j++)indices[i*index.length+j]=i*n+index[j]
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(positions,3))
 geometry.setAttribute('normal',new T.BufferAttribute(normals,3))
 geometry.setAttribute('color',new T.BufferAttribute(colors,3))
 geometry.setIndex(new T.BufferAttribute(indices,1))
 return geometry
}
