
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "./db.js";
import Employee from "./models/employee.js";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

// Connect Database
connectDB();


// 1. Add Employee
app.post("/addEmployee", async (req, res) => {
    try {
        const employee = new Employee(req.body);

        await employee.save();

        res.status(201).json({
            message: "Employee added successfully",
            data: employee
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to add employee",
            error: error.message
        });
    }
});


// 2. Get All Employees
app.get("/getEmployees", async (req, res) => {
    try {
        const employees = await Employee.find();

        res.status(200).json({
            count: employees.length,
            data: employees
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to fetch employees",
            error: error.message
        });
    }
});


// 3. Get Employee By Empid
app.get("/getEmployee/:id", async (req, res) => {
    try {
        const employee = await Employee.findOne({
            Empid: Number(req.params.id)
        });

        if (!employee) {
            return res.status(404).json({
                message: "Employee not found"
            });
        }

        res.status(200).json({
            data: employee
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to fetch employee",
            error: error.message
        });
    }
});


// Start Server after DB connection
const PORT = process.env.PORT || 3000;

connectDB().then(() => {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
});
