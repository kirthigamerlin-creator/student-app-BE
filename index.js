const express = require('express');
const cors = require('cors');
const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const app = express();
app.use(cors({origin: process.env.CLIENT_URL || "*"}));
app.use(express.json());

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/student-management";

mongoose.connect(MONGO_URI).then(() => {
    console.log("DB connected successfully...");
}).catch(() => {
    console.log("Failed to connect DB");
});

const student = mongoose.model('Student', {
    name: String,
    age: Number,
    course: String,
    status: String
});

// fetch all students or filtered students based on query parameters
app.post('/students', (req, res) => {
    const { name = '', course = '', status = '' } = req.body.filters || {};
    const filter = {};

    if (typeof name === 'string' && name.trim()) {
        const escapedName = name.trim()
            .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        filter.name = {
            $regex: escapedName,
            $options: 'i'
        };
    }

    if (typeof course === 'string' && course.trim()) {
        filter.course = course.trim();
    }

    if (typeof status === 'string' && status.trim()) {
        filter.status = status.trim();
    }

    student.find(filter).then((data) => {
        res.set('Cache-Control', 'no-store');
        res.status(200).json(data);
    }).catch(() => {
        res.status(500).json({
            success: false,
            message: 'Failed to fetch students'
        });
    })
});

// add new student
app.post('/addStudent', (req, res) => {
    const newStudent = new student(req.body);
    newStudent.save().then(() => {
        res.status(200).json({
            success: true,
            message: 'Student added successfully'
        });
    }).catch(() => {
        res.status(500).json({
            success: false,
            message: 'Failed to add student'
        });
    });
});


// update student
app.put('/updateStudent/:id', (req, res) => {
    const studentId = req.params.id;
    student.findByIdAndUpdate(studentId, req.body, { new: true }).then((updatedStudent) => {
        if (!updatedStudent) {
            return res.status(404).json({
                success: false,
                message: 'Student not found'
            });
        }
        res.status(200).json({
            success: true,
            message: 'Student updated successfully',
            data: updatedStudent
        });
    }).catch(() => {
        res.status(500).json({
            success: false,
            message: 'Failed to update student'
        });
    });
});

// delete student
app.delete('/deleteStudent/:id', (req, res) => {
    const studentId = req.params.id;
    student.findByIdAndDelete(studentId).then((deletedStudent) => {
        if (!deletedStudent) {
            return res.status(404).json({
                success: false,
                message: 'Student not found'
            });
        }
        res.status(200).json({
            success: true,
            message: 'Student deleted successfully',
            data: deletedStudent
        });
    }).catch(() => {
        res.status(500).json({
            success: false,
            message: 'Failed to delete student'
        });
    });
});

const convertValue = (key, input) => {
    if (key === "age") {
        const number = Number(input);

        if (input === "" || !Number.isFinite(number)) {
            throw new Error("Age must be a valid number");
        }

        return number;
    }

    return String(input);
};

// query students based on specific conditions
app.post("/queryStudents", async (req, res) => {
    try {
        const {
            operator,
            field,
            value
        } = req.body.query || {};
        
        // Allow only fields defined for this query playground.
        const allowedFields = ["name", "age", "course", "status"];
        const allowedOperators = [
            "$gt", "$lt", "$in", "$exists"
        ];

        if (
            !allowedFields.includes(field) ||
            !allowedOperators.includes(operator)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid field or operator"
            });
        }

        let query = {};

        if (operator === "$gt" || operator === "$lt") {
            query[field] = {
                [operator]: convertValue(field, value)
            };
        }

        else if (operator === "$in") {
            if (typeof value !== "string") {
                throw new Error("Enter comma-separated values");
            }

            query[field] = {
                $in: value
                    .split(",")
                    .map((item) => convertValue(field, item.trim()))
            };
        }

        else if (operator === "$exists") {
            if (value !== "true" && value !== "false") {
                throw new Error("Value must be true or false");
            }

            query[field] = {
                $exists: value === "true"
            };
        }

        const students = await student.find(query);

        res.status(200).json({
            success: true,
            count: students.length,
            data: students
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});

app.listen(PORT, () => {
    console.log("Server started...");
});