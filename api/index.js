import express from "express";
import dotenv from "dotenv";
import mongoose  from "mongoose";
import User from "./models/User.js";
import Message from "./models/Message.js";
import jwt from "jsonwebtoken";
import cors from "cors";
import cookieParser from "cookie-parser";
import bcrypt from "bcrypt";

import { setUpWs } from "./websockets/index.js";


dotenv.config();

const app = express();


app.use(express.json());
app.use(cookieParser());

app.use(cors({
  origin: process.env.CLIENT_URL,
  credentials: true
}));

mongoose.connect(process.env.MONGO_URL)
const jwtSecret = process.env.JWT_SECRET;

const bcryptSalt = bcrypt.genSaltSync(10);


app.post('/register' , async (req,res) => {
    const {username , password} = req.body;
    try {
        const hashedPassword = bcrypt.hashSync(password,bcryptSalt)
        const createdUser = await User.create({username,password:hashedPassword});
        jwt.sign({userId:createdUser._id,username}, jwtSecret, (err,token) => {
            if(err) {
                res.status(500).json('Username already exists')
            };
            res.cookie('token',token , {sameSite:'none' , secure:true}).status(201).json({
                id : createdUser._id
            });
        })
    } catch (err){
        if(err)  throw err;
    }
})




app.post('/login', async (req,res)  => {
    const {username,password} = req.body;
    const foundUser = await User.findOne({username});
    if(foundUser){
        const passOk = bcrypt.compareSync(password,foundUser.password);
       if(passOk){
          jwt.sign({userId:foundUser._id,username}, jwtSecret ,{}, (err,token) => {
             if (err) throw err;
             res.cookie('token',token,{sameSite:'none', secure:true}).json({
                id:foundUser._id
             })
          })
       }
    } else {
        res.status(401).json('wrong credentials');
    }
})


app.post('/logout', (req,res)=>{
    res.cookie('token','',{sameSite:'none', secure:true}).json('ok');
})


async function getUserDataFromRequest(req) {
    return new Promise((resolve,reject)=>{
        const token= req.cookies?.token;
        if(token) {
        jwt.verify(token,jwtSecret , (err, userData) => {
            if(err) throw err;
            resolve(userData);
        })
        } else {
            reject('No token found');
        }
    })
}


app.get('/profile',  (req,res) => {
  const token= req.cookies?.token;
  if(token) {
      jwt.verify(token,jwtSecret , (err, userData) => {
          if(err) throw err;
          res.status(201).json(userData);
      })
  } else {
    res.status(401).json('No token');
  }
})

app.get('/people', async (req,res) => {
   const users = await User.find({},{'_id':1,username:1})
    res.json(users);
})



app.get('/messages/:userId',async (req,res)=>{
    const {userId} = req.params;
    const userData = await getUserDataFromRequest(req);
    const ourUserId = userData.userId;

    const messages = await Message.find({
        sender:{$in:[userId,ourUserId]} ,
        recipient:{$in:[userId,ourUserId]} 
    }).sort({createdAt:1});

    res.json(messages);
    
})

const server = app.listen(process.env.PORT || 4000);

export default {app,server};

setUpWs(server);

