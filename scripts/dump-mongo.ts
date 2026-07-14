import fs from "fs";
import connectToDatabase from "../src/lib/mongodb/mongoose";
import mongoose from "mongoose";


async function run() {
  await connectToDatabase();
  const db = mongoose.connection.db;
  
  if (!db) {
    console.error("No db connection");
    process.exit(1);
  }

  const collections = await db.listCollections().toArray();
  
  let markdown = "# MongoDB Collections\n\n";
  markdown += "Here is an overview of your current MongoDB database collections and a sample document from each.\n\n";

  for (const colInfo of collections) {
    const colName = colInfo.name;
    const collection = db.collection(colName);
    const count = await collection.countDocuments();
    const sample = await collection.findOne({});

    markdown += `## ${colName}\n`;
    markdown += `- **Document Count:** ${count}\n\n`;
    
    if (sample) {
      markdown += `**Sample Document:**\n`;
      markdown += "```json\n" + JSON.stringify(sample, null, 2) + "\n```\n\n";
    } else {
      markdown += `*Collection is empty.*\n\n`;
    }
  }

  // The artifact directory where we can write the output
  const artifactDir = "C:\\Users\\Achman Saxena\\.gemini\\antigravity-ide\\brain\\c6323468-a5fa-4151-b0b5-12473e4ebbb2";
  fs.writeFileSync(`${artifactDir}\\mongo_collections_overview.md`, markdown);
  console.log("Successfully wrote mongo_collections_overview.md to artifacts");
  process.exit(0);
}

run();
