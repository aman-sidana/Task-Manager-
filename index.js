require("dotenv").config();
const mongoose = require("mongoose");
const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

const mongoUrl = process.env.MONGO_URL || "mongodb://127.0.0.1:27017/task_manager_db";
const port = process.env.PORT || 6100;

mongoose
    .connect(mongoUrl)
    .then(() => {
        console.log(">>>> Database Connected");
    })
    .catch((err) => {
        console.log("Database connection error:", err);
    });

const userRouter = require("./Routes/userRoute");
app.use('/taskuser', userRouter);

const taskRouter = require("./Routes/taskRoute");
app.use("/task", taskRouter);

app.listen(port, () => {
    console.log(`>>>> Server is Running on port : ${port}`);
});