import {WebSocketServer} from "ws";
import Message from "../models/Message.js";
import jwt from "jsonwebtoken";
export function setUpWs(server){
    const wss = new WebSocketServer({server});
    const jwtSecret = process.env.JWT_SECRET;

wss.on('connection', (connection,req)=>{
    
    function notifyAboutOnlinePeople(){
      [...wss.clients]
        .forEach(client => {
            client.send(JSON.stringify({
                online:  [...wss.clients]
                .map( c => ({userId:c.userId , username:c.username}))
            }))
        })
    }

    connection.isAlive = true;

    connection.timer = setInterval(() => {
        connection.ping();
        connection.deathTimer = setTimeout(() => {
        connection.isAlive = false;
        clearInterval(connection.timer);
        connection.terminate();
        notifyAboutOnlinePeople();
        console.log('dead');
        }, 1000);
    }, 5000);


    connection.on('pong', ()=>{
        clearTimeout(connection.deathTimer);
    })

   connection.on('close', () => {
        clearInterval(connection.timer);
        clearTimeout(connection.deathTimer);
        notifyAboutOnlinePeople();
    });


    const cookies = req.headers.cookie;
    if(cookies){
        const tokenCookieString = cookies.split(';').find(string => string.startsWith('token='));
        if(tokenCookieString) {
            const token = tokenCookieString.split('=')[1];
            if (token){
                jwt.verify(token,jwtSecret,{},(err,userData)=>{
                    if(err) throw err;
                    const {userId,username} = userData;
                    connection.userId = userId;
                    connection.username = username;
                })
            }
        }
    }
    
    
    connection.on('message', async (message)=> {
        const messageData = JSON.parse(message.toString());
        const {recipient,text} = messageData;
        
        
        // we are using userId jo message object mai aayi thi => usssai pehle reciever ko find kr rhe hain
        // and then use text send kr rhe 

    if (recipient && text) {
        const messageDoc = await Message.create({
            sender:connection.userId,
            recipient,
            text
        });

        [...wss.clients]
        .filter(c => c.userId === recipient)
        .forEach(c => c.send(JSON.stringify({
            sender:connection.userId,
            recipient,
            text,
            _id:messageDoc._id
        }))); 
    }
    
    });
   
       // notify everyone when some new user connects
    notifyAboutOnlinePeople();
 
})



}