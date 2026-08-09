const taskModel = require("../Model/taskModel");
const axios = require("axios");
const { parse } = require("csv-parse/sync");

async function fetchGoogleSheetCSV(spreadsheetId) {
    const csvUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv`;
    const response = await axios.get(csvUrl, { responseType: 'text' });
    const csvText = response.data;
    const records = parse(csvText, {
        skip_empty_lines: true,
        trim: true
    });
    return records;
}

function extractSpreadsheetId(input) {
    if (!input) return "";
    const match = input.match(/\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : input.trim();
}

function normalizeStatus(input) {
    if (!input) return "pending";
    const s = input.toString().trim().toLowerCase().replace(/[\s_]+/g, "-");
    if (s === "completed" || s === "done" || s === "complete") return "done";
    if (s === "in-progress" || s === "inprogress" || s === "in_progress" || s === "progress") return "in-progress";
    return "pending";
}

exports.addTask = async (req, res) => {
    try {
        const { taskName, description, duedate, status } = req.body;

        if (!taskName) {
            return res.status(400).json({
                success: false,
                message: "Task name is required"
            });
        }

        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized user"
            });
        }

        const data = {
            taskName,
            description: description || "",
            duedate: duedate || new Date(),
            status: normalizeStatus(status),
            user: req.user._id
        };

        const result = await taskModel.create(data);

        return res.status(201).json({
            success: true,
            message: "Task added successfully",
            result
        });
    } catch (error) {
        console.log("Add Task Error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};

exports.allTask = async (req, res) => {
    try {
        const { search, status, sortBy = "createdAt", order = "desc", page = 1, limit = 6 } = req.query;

        const query = {};

        if (req.user && req.user.role !== "admin") {
            query.user = req.user._id;
        }

        if (search) {
            query.$or = [
                { taskName: { $regex: search, $options: "i" } },
                { description: { $regex: search, $options: "i" } }
            ];
        }

        if (status && status !== "all") {
            const norm = normalizeStatus(status);
            query.status = { $regex: new RegExp(`^${norm.replace("-", "[\\s_-]*")}$`, "i") };
        }

        const pageNum = parseInt(page, 10) || 1;
        const limitNum = parseInt(limit, 10) || 6;
        const skip = (pageNum - 1) * limitNum;

        const sortOrder = order === "asc" ? 1 : -1;
        const sortOptions = {};
        sortOptions[sortBy] = sortOrder;

        const totalTasks = await taskModel.countDocuments(query);
        const tasks = await taskModel
            .find(query)
            .sort(sortOptions)
            .skip(skip)
            .limit(limitNum);

        const totalPages = Math.ceil(totalTasks / limitNum) || 1;

        return res.status(200).json({
            tasks,
            totalTasks,
            totalPages,
            currentPage: pageNum
        });
    } catch (error) {
        console.log("All Tasks Error:", error);
        return res.status(500).json({
            message: "Unable to fetch tasks"
        });
    }
};

exports.deletetask = async (req, res) => {
    try {
        const id = req.params.id;

        if (!id) {
            return res.status(400).json({
                message: "Task id is required"
            });
        }

        const result = await taskModel.findByIdAndDelete(id);

        if (!result) {
            return res.status(404).json({
                message: "Task not found"
            });
        }

        return res.status(200).json({
            message: "Task deleted successfully",
            result
        });
    } catch (error) {
        console.log("Delete Task Error:", error);
        return res.status(400).json({
            message: "Delete failed"
        });
    }
};

exports.updatetask = async (req, res) => {
    try {
        const id = req.params.id;

        if (!id) {
            return res.status(400).json({
                message: "Task id is required"
            });
        }

        const { taskName, description, duedate, status } = req.body;
        const updateData = {};
        if (taskName !== undefined) updateData.taskName = taskName;
        if (description !== undefined) updateData.description = description;
        if (duedate !== undefined) updateData.duedate = duedate;
        if (status !== undefined) updateData.status = normalizeStatus(status);

        const result = await taskModel.findByIdAndUpdate(
            id,
            updateData,
            { new: true }
        );

        if (!result) {
            return res.status(404).json({
                message: "Task not found"
            });
        }

        return res.status(200).json({
            message: "Task updated successfully",
            result
        });
    } catch (error) {
        console.log("Update Task Error:", error);
        return res.status(500).json({
            message: "Internal server error"
        });
    }
};

exports.statusdone = async (req, res) => {
    try {
        const id = req.params.id;

        if (!id) {
            return res.status(400).json({
                message: "Task id is required"
            });
        }

        const { status } = req.body;

        const task = await taskModel.findById(id);

        if (!task) {
            return res.status(404).json({
                message: "Task not found"
            });
        }

        const newStatus = status || (task.status === "done" ? "pending" : "done");

        const result = await taskModel.findByIdAndUpdate(
            id,
            { status: newStatus },
            { new: true }
        );

        return res.status(200).json({
            message: "Status changed successfully",
            result
        });
    } catch (error) {
        console.log("Status Done Error:", error);
        return res.status(500).json({
            message: "Internal server error"
        });
    }
};

exports.googlesheetheader = async (req, res) => {
    try {
        const { spreadsheetLink, spreadsheetId } = req.body;
        const targetId = extractSpreadsheetId(spreadsheetLink || spreadsheetId || process.env.GOOGLE_SPREADSHEET_ID);

        if (!targetId) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid Google Spreadsheet Link or ID"
            });
        }

        const rows = await fetchGoogleSheetCSV(targetId);
        if (!rows || rows.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Spreadsheet is empty or headers could not be read"
            });
        }

        const headerRow = rows[0];
        return res.status(200).json({
            success: true,
            spreadsheetId: targetId,
            headers: headerRow
        });
    } catch (error) {
        console.log("Fetch Header Error:", error.message);
        return res.status(400).json({
            success: false,
            message: "Unable to fetch spreadsheet CSV. Please ensure the Google Sheet link is public ('Anyone with the link can view')."
        });
    }
};

exports.googlesheetadd = async (req, res) => {
    try {
        let { spreadsheetLink, spreadsheetId, action = "import", columnMap = {} } = req.body;
        const targetId = extractSpreadsheetId(spreadsheetLink || spreadsheetId || process.env.GOOGLE_SPREADSHEET_ID);

        if (!targetId) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid Google Spreadsheet Link or ID"
            });
        }

        if (action === "import") {
            const rows = await fetchGoogleSheetCSV(targetId);
            if (!rows || rows.length < 2) {
                return res.status(400).json({
                    success: false,
                    message: "No data rows found in Google Spreadsheet"
                });
            }

            const titleIdx = columnMap.titleIndex !== undefined ? Number(columnMap.titleIndex) : 0;
            const descIdx = columnMap.descIndex !== undefined ? Number(columnMap.descIndex) : 1;
            const dateIdx = columnMap.dateIndex !== undefined ? Number(columnMap.dateIndex) : 2;
            const statusIdx = columnMap.statusIndex !== undefined ? Number(columnMap.statusIndex) : 3;

            let createdCount = 0;
            let updatedCount = 0;

            for (let i = 1; i < rows.length; i++) {
                const row = rows[i];
                const taskName = row[titleIdx] ? row[titleIdx].toString().trim() : "";
                const description = row[descIdx] ? row[descIdx].toString().trim() : "";
                const rawDate = row[dateIdx] ? row[dateIdx].toString().trim() : "";
                const rawStatus = row[statusIdx] ? row[statusIdx].toString().trim() : "pending";
                const normalizedStatus = normalizeStatus(rawStatus);

                if (taskName) {
                    const parsedDate = rawDate ? new Date(rawDate) : new Date();
                    const validDate = isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

                    const existingTask = await taskModel.findOne({
                        user: req.user._id,
                        taskName: taskName
                    });

                    if (existingTask) {
                        await taskModel.findByIdAndUpdate(existingTask._id, {
                            description: description || existingTask.description,
                            duedate: validDate,
                            status: normalizedStatus
                        });
                        updatedCount++;
                    } else {
                        await taskModel.create({
                            taskName,
                            description,
                            duedate: validDate,
                            status: normalizedStatus,
                            user: req.user._id
                        });
                        createdCount++;
                    }
                }
            }

            return res.status(200).json({
                success: true,
                message: `Import Completed! ${createdCount} new tasks created, ${updatedCount} existing tasks updated.`,
                createdCount,
                updatedCount
            });
        } else {
            const query = req.user && req.user.role !== "admin" ? { user: req.user._id } : {};
            const tasks = await taskModel.find(query).sort({ createdAt: -1 });

            return res.status(200).json({
                success: true,
                message: `Export ready for ${tasks.length} tasks!`,
                rowCount: tasks.length
            });
        }
    } catch (error) {
        console.log("Google Sheet Error:", error.message);
        return res.status(400).json({
            success: false,
            message: "Unable to process Google Spreadsheet. Please ensure the link is public ('Anyone with the link can view')."
        });
    }
};