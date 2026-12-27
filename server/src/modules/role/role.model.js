import mongoose from "mongoose";
import { ROLES } from "../../constants/index.js";

const roleSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "School",
      required: [true, "schoolId is required"],
      index: true,
    },
    name: {
      type: String,
      required: [true, "Role name is required"],
      trim: true,
      maxlength: 60,
    },
    key: {
      type: String,
      required: [true, "Role key is required"],
      trim: true,
      lowercase: true,
      maxlength: 50,
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 200,
    },
    baseRole: {
      type: String,
      enum: [ROLES.ADMIN, ROLES.TEACHER, ROLES.ACCOUNTANT, ROLES.STUDENT, ROLES.PARENT],
      default: ROLES.TEACHER,
      required: true,
    },
    permissions: {
      type: [String],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

roleSchema.index({ schoolId: 1, key: 1 }, { unique: true });

export const Role = mongoose.models.Role || mongoose.model("Role", roleSchema);
