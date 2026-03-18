// const express = require("express");
// const multer = require("multer");
// const Target = require("../models/Target");
// const compileTargets = require("../utils/compileTargets");

// const router = express.Router();

// const storage = multer.diskStorage({
//   destination: (req, file, cb) => {
//     if (file.mimetype.startsWith("image"))
//       cb(null, "uploads/images");
//     else
//       cb(null, "uploads/videos");
//   },
//   filename: (req, file, cb) => {
//     cb(null, Date.now() + "-" + file.originalname);
//   },
// });

// const upload = multer({ storage });


// async function reorderIndexes() {


//   const targets = await Target.find().sort({ createdAt: 1 });

//   for (let i = 0; i < targets.length; i++) {
//     targets[i].index = i;
//     await targets[i].save();
//   }

//   console.log("Indexes reordered correctly");
// }


// router.post(
//   "/upload",
//   upload.fields([
//     { name: "image" },
//     { name: "video" },
//      { name: "companyLogo", maxCount: 1 }, 
//   ]),
//   async (req, res) => {
//     try {
//       const target = new Target({
//         name: req.body.name,
//         imagePath: req.files.image[0].path,
//         videoPath: req.files.video[0].path,
//         index: 0,
//         companyName: req.body.companyName,  
//         companyUrl: req.body.companyUrl,
//         createdAt: new Date(),
//       });

//       await target.save();


//       await reorderIndexes();


//       await compileTargets();

//       res.json({ message: "Uploaded + reordered + compiled", target });

//     } catch (err) {
//       console.error(err);
//       res.status(500).json(err);
//     }
//   }
// );


// router.delete("/:id", async (req, res) => {
//   try {
//     await Target.findByIdAndDelete(req.params.id);


//     await reorderIndexes();


//     await compileTargets();

//     res.json({ message: "Deleted + reordered + compiled" });

//   } catch (err) {
//     res.status(500).json(err);
//   }
// });


// router.get("/", async (req, res) => {
//   const targets = await Target.find().sort({ index: 1 });
//   res.json(targets);
// });

// module.exports = router;

const express = require("express");
const multer = require("multer");
const Target = require("../models/Target");
const compileTargets = require("../utils/compileTargets");

const router = express.Router();

/* =========================
   MULTER STORAGE
========================= */
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === "video") {
      cb(null, "uploads/videos");
    } else {
      cb(null, "uploads/images"); // image + logo
    }
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

/* =========================
   MULTER SETUP
========================= */
const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
});

/* =========================
   REORDER INDEX
========================= */
async function reorderIndexes() {
  const targets = await Target.find().sort({ createdAt: 1 });

  for (let i = 0; i < targets.length; i++) {
    targets[i].index = i;
    await targets[i].save();
  }

  console.log("✅ Indexes reordered correctly");
}

/* =========================
   UPLOAD ROUTE
========================= */
router.post(
  "/upload",
  upload.fields([
    { name: "image", maxCount: 1 },
    { name: "video", maxCount: 1 },
    { name: "companyLogo", maxCount: 1 }, // ✅ FIXED
  ]),
  async (req, res) => {
    try {
      console.log("FILES:", req.files);

      const imageFile = req.files?.image?.[0];
      const videoFile = req.files?.video?.[0];
      const logoFile = req.files?.companyLogo?.[0];

      // 🔥 VALIDATION
      if (!imageFile || !videoFile) {
        return res.status(400).json({
          error: "Image and Video are required",
        });
      }

      const target = new Target({
        name: req.body.name,

        // 🔥 FIX WINDOWS PATH ISSUE
        imagePath: imageFile.path.replace(/\\/g, "/"),
        videoPath: videoFile.path.replace(/\\/g, "/"),

        // 🔥 SAVE LOGO (THIS WAS MISSING)
        companyLogo: logoFile
          ? logoFile.path.replace(/\\/g, "/")
          : null,

        companyName: req.body.companyName,
        companyUrl: req.body.companyUrl,
        index: 0,
        createdAt: new Date(),
      });

      await target.save();

      // 🔥 Reorder indexes safely
      await reorderIndexes();

      // 🔥 Recompile targets
      await compileTargets();

      res.json({
        message: "✅ Uploaded + reordered + compiled",
        target,
      });

    } catch (err) {
      console.error("UPLOAD ERROR:", err);
      res.status(500).json({ error: err.message });
    }
  }
);

/* =========================
   DELETE ROUTE
========================= */
router.delete("/:id", async (req, res) => {
  try {
    await Target.findByIdAndDelete(req.params.id);

    await reorderIndexes();
    await compileTargets();

    res.json({ message: "Deleted + reordered + compiled" });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* =========================
   GET ALL TARGETS
========================= */
router.get("/", async (req, res) => {
  try {
    const targets = await Target.find().sort({ index: 1 });
    res.json(targets);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
// hello