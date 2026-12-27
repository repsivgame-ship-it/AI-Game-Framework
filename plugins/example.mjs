// Enable with "plugins": ["plugins/example.mjs"]. Trusted code only.
export default function install({session}){session.on('collect',(id,state)=>{state.message='Delivery '+(id+1)+' collected';});}
