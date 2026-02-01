// Stands in for Google in the tests. /mode sets who signs in and what goes wrong.
import http from 'http'
let mode={sub:'g-a',email:'Amina@example.com'};const codes=new Map(),b=o=>Buffer.from(JSON.stringify(o)).toString('base64url')
