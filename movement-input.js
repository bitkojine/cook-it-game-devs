export class MovementInput {
 constructor(){this.keys=new Set();this.pointers=new Map()}
 press(key){this.keys.add(key)}
 release(key){this.keys.delete(key)}
 start(pointerId,key){this.pointers.set(pointerId,key)}
 end(pointerId){this.pointers.delete(pointerId)}
 clear(){this.keys.clear();this.pointers.clear()}
 active(){return new Set([...this.keys,...this.pointers.values()])}
}
