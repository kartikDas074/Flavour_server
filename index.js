const express = require("express");
const cors = require("cors");
const { MongoClient } = require("mongodb");
const { ObjectId } = require("mongodb");
require("dotenv").config();
const app = express();
const PORT = process.env.PORT;

const client = new MongoClient(process.env.MONGODB_URI);
// Middlewares
app.use(cors());
app.use(express.json());

// Home Route
app.get("/", (req, res) => {
  res.send("FlavourMind is running");
});

async function connectToMongoDB() {
  try {
   // await client.connect();
    const myDB = await client.db("FlavourMind");
    const foods = await myDB.collection("menu");
    const orders = await myDB.collection("orders");
    const blogs = await myDB.collection("blogs");
    const reviews = await myDB.collection("reviews");
    const categories = await myDB.collection("catagories");

    /* ===========================
        FOODS API
=========================== */

    // Create Food
    app.post("/foods", async (req, res) => {
      try {
        const result = await foods.insertOne(req.body);

        res.status(201).json({
          success: true,
          message: "Food added successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to add food.",
          data: error.message,
        });
      }
    });

    // Update Food
    app.patch("/foods/:id", async (req, res) => {
      try {
        const result = await foods.updateOne(
          { _id: new ObjectId(req.params.id) },
          { $set: req.body },
        );

        if (!result.matchedCount) {
          return res.status(404).json({
            success: false,
            message: "Food not found.",
          });
        }

        res.json({
          success: true,
          message: "Food updated successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to update food.",
          data: error.message,
        });
      }
    });

    // Delete Food
    app.delete("/foods/:id", async (req, res) => {
      try {
        const result = await foods.deleteOne({
          _id: new ObjectId(req.params.id),
        });

        if (!result.deletedCount) {
          return res.status(404).json({
            success: false,
            message: "Food not found.",
          });
        }

        res.json({
          success: true,
          message: "Food deleted successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to delete food.",
          data: error.message,
        });
      }
    });
    app.get("/foods", async (req, res) => {
      try {
        const {
          page = 1,
          limit = 10,

          search = "",

          category,

          status,

          featured,

          todaySpecial,

          minPrice,

          maxPrice,

          minRating,

          maxCalories,

          sortBy = "createdAt",

          order = "desc",
        } = req.query;

        const query = {};

        // Search
        if (search) {
          query.$or = [
            {
              name: {
                $regex: search,
                $options: "i",
              },
            },
            {
              description: {
                $regex: search,
                $options: "i",
              },
            },
          ];
        }

        // Category
        if (category) {
          query.category = category;
        }

        // Status
        if (status) {
          query.status = status;
        }

        // Featured
        if (featured !== undefined) {
          query.featured = featured === "true";
        }

        // Today Special
        if (todaySpecial !== undefined) {
          query.todaySpecial = todaySpecial === "true";
        }

        // Price Filter
        if (minPrice || maxPrice) {
          query.price = {};

          if (minPrice) {
            query.price.$gte = Number(minPrice);
          }

          if (maxPrice) {
            query.price.$lte = Number(maxPrice);
          }
        }

        // Rating
        if (minRating) {
          query.rating = {
            $gte: Number(minRating),
          };
        }

        // Calories
        if (maxCalories) {
          query.calories = {
            $lte: Number(maxCalories),
          };
        }

        const skip = (Number(page) - 1) * Number(limit);

        const sort = {
          [sortBy]: order === "asc" ? 1 : -1,
        };

        const foodsData = await foods
          .find(query)
          .sort(sort)
          .skip(skip)
          .limit(Number(limit))
          .toArray();
        // console.log(foodsData);
        const total = await foods.countDocuments(query);

        res.status(200).json({
          success: true,
          message: "Foods fetched successfully",

          pagination: {
            total,

            page: Number(page),

            limit: Number(limit),

            totalPages: Math.ceil(total / limit),
          },

          data: foodsData,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: error.message,
        });
      }
    });

    app.get("/foods/:id", async (req, res) => {
      try {
        const { id } = req.params;

        const food = await foods.findOne({
          _id: new ObjectId(id),
        });

        if (!food) {
          return res.status(404).json({
            success: false,
            message: "Food not found.",
          });
        }

        res.status(200).json({
          success: true,
          message: "Food fetched successfully.",
          data: food,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to fetch food.",
          data: error.message,
        });
      }
    });
    /* ===========================
        ORDERS API
=========================== */
    app.get("/orders", async (req, res) => {
      try {
        const {
          page = 1,
          limit = 10,
          search = "",
          status,
          paymentStatus,
          orderType,
          paymentMethod,
          sort = "newest",
        } = req.query;

        const pageNumber = Number(page);
        const limitNumber = Number(limit);

        const query = {};

        // Search by customer name or order id
        if (search) {
          query.$or = [
            {
              "customer.name": {
                $regex: search,
                $options: "i",
              },
            },
            {
              orderId: {
                $regex: search,
                $options: "i",
              },
            },
          ];
        }

        if (status && status !== "all") {
          query.status = status;
        }

        if (paymentStatus && paymentStatus !== "all") {
          query.paymentStatus = paymentStatus;
        }

        if (orderType && orderType !== "all") {
          query.orderType = orderType;
        }

        if (paymentMethod && paymentMethod !== "all") {
          query.paymentMethod = paymentMethod;
        }

        let sortQuery = {};

        switch (sort) {
          case "oldest":
            sortQuery = { createdAt: 1 };
            break;

          case "priceHigh":
            sortQuery = { "billing.totalAmount": -1 };
            break;

          case "priceLow":
            sortQuery = { "billing.totalAmount": 1 };
            break;

          default:
            sortQuery = { createdAt: -1 };
        }

        const totalOrders = await orders.countDocuments(query);

        const data = await orders
          .find(query)
          .sort(sortQuery)
          .skip((pageNumber - 1) * limitNumber)
          .limit(limitNumber)
          .toArray();

        // Dashboard Cards

        const [
          totalRevenueResult,
          pendingOrders,
          completedOrders,
          cancelledOrders,
        ] = await Promise.all([
          orders
            .aggregate([
              {
                $match: {
                  paymentStatus: "paid",
                },
              },
              {
                $group: {
                  _id: null,
                  revenue: {
                    $sum: "$billing.totalAmount",
                  },
                },
              },
            ])
            .toArray(),

          orders.countDocuments({ status: "pending" }),

          orders.countDocuments({ status: "completed" }),

          orders.countDocuments({ status: "cancelled" }),
        ]);

        res.status(200).json({
          success: true,
          message: "Orders fetched successfully.",

          data,

          pagination: {
            currentPage: pageNumber,
            limit: limitNumber,
            totalOrders,
            totalPages: Math.ceil(totalOrders / limitNumber),
            hasNext: pageNumber * limitNumber < totalOrders,
            hasPrev: pageNumber > 1,
          },

          summary: {
            totalOrders,
            totalRevenue:
              totalRevenueResult.length > 0
                ? Number(totalRevenueResult[0].revenue.toFixed(2))
                : 0,

            pendingOrders,
            completedOrders,
            cancelledOrders,
          },
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to fetch orders.",
          data: error.message,
        });
      }
    });
    app.post("/orders", async (req, res) => {
      try {
        const result = await orders.insertOne(req.body);

        res.status(201).json({
          success: true,
          message: "Order placed successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to place order.",
          data: error.message,
        });
      }
    });

    app.patch("/orders/:id", async (req, res) => {
      try {
        const result = await orders.updateOne(
          { _id: new ObjectId(req.params.id) },
          { $set: req.body },
        );

        if (!result.matchedCount) {
          return res.status(404).json({
            success: false,
            message: "Order not found.",
          });
        }

        res.json({
          success: true,
          message: "Order updated successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to update order.",
          data: error.message,
        });
      }
    });

    app.delete("/orders/:id", async (req, res) => {
      try {
        const result = await orders.deleteOne({
          _id: new ObjectId(req.params.id),
        });

        if (!result.deletedCount) {
          return res.status(404).json({
            success: false,
            message: "Order not found.",
          });
        }

        res.json({
          success: true,
          message: "Order deleted successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to delete order.",
          data: error.message,
        });
      }
    });

    /* ===========================
        BLOGS API
=========================== */

    app.post("/blogs", async (req, res) => {
      try {
        const result = await blogs.insertOne(req.body);

        res.status(201).json({
          success: true,
          message: "Blog created successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to create blog.",
          data: error.message,
        });
      }
    });

    app.patch("/blogs/:id", async (req, res) => {
      try {
        const result = await blogs.updateOne(
          { _id: new ObjectId(req.params.id) },
          { $set: req.body },
        );

        if (!result.matchedCount) {
          return res.status(404).json({
            success: false,
            message: "Blog not found.",
          });
        }

        res.json({
          success: true,
          message: "Blog updated successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to update blog.",
          data: error.message,
        });
      }
    });

    app.delete("/blogs/:id", async (req, res) => {
      try {
        const result = await blogs.deleteOne({
          _id: new ObjectId(req.params.id),
        });

        if (!result.deletedCount) {
          return res.status(404).json({
            success: false,
            message: "Blog not found.",
          });
        }

        res.json({
          success: true,
          message: "Blog deleted successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to delete blog.",
          data: error.message,
        });
      }
    });

    /* ===========================
        REVIEWS API
=========================== */

    app.post("/reviews", async (req, res) => {
      try {
        const result = await reviews.insertOne(req.body);

        res.status(201).json({
          success: true,
          message: "Review added successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to add review.",
          data: error.message,
        });
      }
    });

    app.patch("/reviews/:id", async (req, res) => {
      try {
        const result = await reviews.updateOne(
          { _id: new ObjectId(req.params.id) },
          { $set: req.body },
        );

        if (!result.matchedCount) {
          return res.status(404).json({
            success: false,
            message: "Review not found.",
          });
        }

        res.json({
          success: true,
          message: "Review updated successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to update review.",
          data: error.message,
        });
      }
    });

    app.delete("/reviews/:id", async (req, res) => {
      try {
        const result = await reviews.deleteOne({
          _id: new ObjectId(req.params.id),
        });

        if (!result.deletedCount) {
          return res.status(404).json({
            success: false,
            message: "Review not found.",
          });
        }

        res.json({
          success: true,
          message: "Review deleted successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to delete review.",
          data: error.message,
        });
      }
    });

    /* ===========================
     Catagory
=========================== */
    app.get("/categories", async (req, res) => {
      try {
        const result = await categories.find().toArray();
        console.log(result);
        console.log("terimaki");
        res.status(200).json({
          success: true,
          message: "Categories fetched successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to fetch categories.",
          data: error.message,
        });
      }
    });

    app.post("/categories", async (req, res) => {
      try {
        const category = req.body;

        const result = await categories.insertOne(category);

        res.status(201).json({
          success: true,
          message: "Category created successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to create category.",
          data: error.message,
        });
      }
    });

    app.patch("/categories/:id", async (req, res) => {
      try {
        const result = await categories.updateOne(
          { _id: new ObjectId(req.params.id) },
          { $set: req.body },
        );

        if (!result.matchedCount) {
          return res.status(404).json({
            success: false,
            message: "Category not found.",
          });
        }

        res.status(200).json({
          success: true,
          message: "Category updated successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to update category.",
          data: error.message,
        });
      }
    });

    app.delete("/categories/:id", async (req, res) => {
      try {
        const result = await categories.deleteOne({
          _id: new ObjectId(req.params.id),
        });

        if (!result.deletedCount) {
          return res.status(404).json({
            success: false,
            message: "Category not found.",
          });
        }

        res.status(200).json({
          success: true,
          message: "Category deleted successfully.",
          data: result,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Failed to delete category.",
          data: error.message,
        });
      }
    });

    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}
// Call this only when your application terminates
async function disconnectFromMongoDB() {
  await client.close();
}
connectToMongoDB();
// Start Server
app.listen(PORT, () => {
  console.log(`My server`);
});
