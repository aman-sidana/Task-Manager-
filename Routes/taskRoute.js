const express = require("express");
const router = express.Router();

const taskController = require("../Controller/taskController");
const auth = require("../auth/auth");

router.post("/addtask", auth, taskController.addTask);
router.get("/alltask", auth, taskController.allTask);
router.patch("/updatetask/:id", auth, taskController.updatetask);
router.delete("/deletetask/:id", auth, taskController.deletetask);
router.patch("/statusdone/:id", auth, taskController.statusdone);
router.post("/googlesheetadd", auth, taskController.googlesheetadd);
router.post("/googlesheetheader", auth, taskController.googlesheetheader);

module.exports = router;