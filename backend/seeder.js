import mongoose from "mongoose";
import colors from "colors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

// Same env file as server.js, found from this file so it works from any directory
const envFile = `.env.${process.env.NODE_ENV || "development"}`;
dotenv.config({
  path: path.join(path.dirname(fileURLToPath(import.meta.url)), "..", envFile),
});

import users from "./data/users.js";
import exercises from "./data/exercises.js";
import workouts from "./data/workouts.js";
import templateExercises from "./data/template-exercises.js";
import exerciseImages from "./data/exercise-images.js";
import User from "./models/user-model.js";
import Exercise from "./models/exercise-model.js";
import WorkoutTemplate from "./models/workout-template-model.js";
import TemplateExercise from "./models/template-exercise-model.js";
import connectDB from "./config/db.js";


// Start/finish photo paths for an exercise, from data/exercise-images.js
const imagesFor = (name) => {
  const id = exerciseImages[name];
  return id
    ? [`/exercise-images/${id}/0.jpg`, `/exercise-images/${id}/1.jpg`]
    : [];
};
const withImages = (exercise) => ({
  ...exercise,
  images: imagesFor(exercise.name),
});

const importData = async () => {
  try {
    await User.deleteMany();
    await Exercise.deleteMany();
    await WorkoutTemplate.deleteMany();
    await TemplateExercise.deleteMany();

    const createdUsers = await User.insertMany(users);
    const adminUser = createdUsers[0]._id;

    const createdExercises = await Exercise.insertMany(
      exercises.map(withImages)
    );

    const exerciseMap = {};
    createdExercises.forEach((exercise) => {
      exerciseMap[exercise.name] = exercise._id;
    });

    const sampleWorkouts = workouts.map((workout) => {
      return {
        ...workout,
        user: adminUser,
      };
    });

    const createdWorkouts = await WorkoutTemplate.insertMany(sampleWorkouts);

    const workoutMap = {};
    createdWorkouts.forEach((workout) => {
      workoutMap[workout.name] = workout._id;
    });

    const templateExercisesList = [];
    for (const [workoutName, exercises] of Object.entries(templateExercises)) {
      const workoutId = workoutMap[workoutName];
      if (workoutId) {
        exercises.forEach((exercise) => {
          const exerciseId = exerciseMap[exercise.exerciseName];
          if (exerciseId) {
            templateExercisesList.push({
              workoutTemplate: workoutId,
              exercise: exerciseId,
              orderIndex: exercise.orderIndex,
              targetSets: exercise.targetSets,
              targetReps: exercise.targetReps,
              targetWeight: exercise.targetWeight,
              targetDurationSeconds: exercise.targetDurationSeconds,
              restSeconds: exercise.restSeconds,
              notes: exercise.notes,
            });
          }
        });
      }
    }

    await TemplateExercise.insertMany(templateExercisesList);

    console.log("Data Imported!".green.inverse);
    process.exit();
  } catch (error) {
    console.error(`${error}`.red.inverse);
    process.exit(1);
  }
};

const destroyData = async () => {
  try {
    await User.deleteMany();
    await Exercise.deleteMany();
    await WorkoutTemplate.deleteMany();
    await TemplateExercise.deleteMany();

    console.log("Data Destroyed!".red.inverse);
    process.exit();
  } catch (error) {
    console.error(`${error}`.red.inverse);
    process.exit(1);
  }
};

const upsertExercises = async () => {
  try {
    let inserted = 0;
    let skipped = 0;
    for (const exercise of exercises) {
      const result = await Exercise.updateOne(
        { name: exercise.name },
        { $setOnInsert: withImages(exercise) },
        { upsert: true }
      );
      if (result.upsertedCount > 0) {
        inserted++;
      } else {
        skipped++;
      }
    }
    console.log(`Exercises seeded: ${inserted} inserted, ${skipped} already existed.`.green.inverse);
    process.exit();
  } catch (error) {
    console.error(`${error}`.red.inverse);
    process.exit(1);
  }
};

// Sets photos on exercises already in the database, matched by name.
// Leaves everything else alone; safe to run repeatedly.
const updateExerciseImages = async () => {
  try {
    let updated = 0;
    let missing = 0;
    for (const exercise of exercises) {
      const result = await Exercise.updateOne(
        { name: exercise.name },
        { $set: { images: imagesFor(exercise.name) } }
      );
      if (result.matchedCount === 0) missing++;
      else if (result.modifiedCount > 0) updated++;
    }
    console.log(
      `Exercise images: ${updated} updated, ${missing} not in database.`.green
        .inverse
    );
    process.exit();
  } catch (error) {
    console.error(`${error}`.red.inverse);
    process.exit(1);
  }
};

const upsertTemplateExercises = async () => {
  try {
    let inserted = 0;
    let skipped = 0;
    let missing = [];

    for (const [workoutName, entries] of Object.entries(templateExercises)) {
      const template = await WorkoutTemplate.findOne({ name: workoutName });
      if (!template) {
        console.log(`Template not found: "${workoutName}" — skipping`.yellow);
        continue;
      }

      for (const entry of entries) {
        const exercise = await Exercise.findOne({ name: entry.exerciseName });
        if (!exercise) {
          missing.push(entry.exerciseName);
          continue;
        }

        const exists = await TemplateExercise.findOne({
          workoutTemplate: template._id,
          exercise: exercise._id,
        });

        if (exists) {
          skipped++;
        } else {
          await TemplateExercise.create({
            workoutTemplate: template._id,
            exercise: exercise._id,
            orderIndex: entry.orderIndex,
            targetSets: entry.targetSets,
            targetReps: entry.targetReps,
            targetWeight: entry.targetWeight,
            targetDurationSeconds: entry.targetDurationSeconds,
            restSeconds: entry.restSeconds,
            notes: entry.notes,
          });
          inserted++;
        }
      }
    }

    if (missing.length) {
      console.log(`Exercises not found in DB: ${missing.join(", ")}`.yellow);
    }
    console.log(`Template exercises seeded: ${inserted} inserted, ${skipped} already existed.`.green.inverse);
    process.exit();
  } catch (error) {
    console.error(`${error}`.red.inverse);
    process.exit(1);
  }
};

// Makes the database's exercises and templates match the data files, leaving
// users and everything they've logged alone. Records are updated in place
// (matched by name) rather than recreated, because workout sessions, PRs and
// goals point at exercise and template ids. Nothing missing from the data
// files is deleted, and users' own unapproved exercises/templates are never
// matched, even if they share a name.
const syncSeedData = async () => {
  try {
    // Every template exercise must name a seed exercise, or it would
    // silently drop out of its template. Check before writing anything.
    const seedNames = new Set(exercises.map((e) => e.name));
    const unknown = Object.entries(templateExercises).flatMap(
      ([workoutName, entries]) =>
        entries
          .filter((entry) => !seedNames.has(entry.exerciseName))
          .map((entry) => `"${entry.exerciseName}" (in "${workoutName}")`)
    );
    if (unknown.length) {
      throw new Error(
        `Template exercises not in data/exercises.js: ${unknown.join(", ")}`
      );
    }

    const admin = await User.findOne({ isAdmin: true });
    if (!admin) {
      throw new Error("No admin user to own new templates — run --reset instead");
    }

    // Exercises: system ones, or user submissions an admin approved
    const shared = { $or: [{ user: null }, { isApproved: true }] };
    const exerciseMap = {};
    let exercisesAdded = 0;
    for (const exercise of exercises) {
      const result = await Exercise.findOneAndUpdate(
        { name: exercise.name, ...shared },
        { $set: withImages(exercise) },
        { upsert: true, new: true, includeResultMetadata: true }
      );
      if (!result.lastErrorObject?.updatedExisting) exercisesAdded++;
      exerciseMap[exercise.name] = result.value._id;
    }

    // Templates, then each one's exercise list is replaced wholesale so
    // removals and reordering in the data file carry over
    let templatesAdded = 0;
    for (const workout of workouts) {
      const result = await WorkoutTemplate.findOneAndUpdate(
        { name: workout.name, isApproved: true },
        { $set: workout, $setOnInsert: { user: admin._id } },
        { upsert: true, new: true, includeResultMetadata: true }
      );
      if (!result.lastErrorObject?.updatedExisting) templatesAdded++;
      const templateId = result.value._id;

      await TemplateExercise.deleteMany({ workoutTemplate: templateId });
      await TemplateExercise.insertMany(
        (templateExercises[workout.name] ?? []).map((entry) => ({
          workoutTemplate: templateId,
          exercise: exerciseMap[entry.exerciseName],
          orderIndex: entry.orderIndex,
          targetSets: entry.targetSets,
          targetReps: entry.targetReps,
          targetWeight: entry.targetWeight,
          targetDurationSeconds: entry.targetDurationSeconds,
          restSeconds: entry.restSeconds,
          notes: entry.notes,
        }))
      );
    }

    console.log(
      `Synced ${exercises.length} exercises (${exercisesAdded} new) and ${workouts.length} templates (${templatesAdded} new).`
        .green.inverse
    );
    process.exit();
  } catch (error) {
    console.error(`${error}`.red.inverse);
    process.exit(1);
  }
};

// Destructive commands need an explicit flag; running with no flag (or an
// unknown one) only prints usage, so a typo can't wipe the database.
const commands = {
  "--reset": [importData, "DELETE all users, exercises and templates, then re-seed"],
  "--destroy": [destroyData, "DELETE all users, exercises and templates"],
  "--exercises-only": [upsertExercises, "insert seed exercises that are missing"],
  "--exercise-images": [updateExerciseImages, "set photos on existing exercises"],
  "--templates-only": [upsertTemplateExercises, "insert missing template exercises"],
  "--sync": [syncSeedData, "update exercises and templates to match the data files (keeps users and logs)"],
};

const command = commands[process.argv[2]];
if (command) {
  connectDB();
  command[0]();
} else {
  console.log("Usage: node seeder.js <flag>\n");
  for (const [flag, [, description]] of Object.entries(commands)) {
    console.log(`  ${flag.padEnd(20)} ${description}`);
  }
  process.exit(1);
}
