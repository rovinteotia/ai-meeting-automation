import "dotenv/config";
import mongoose from "mongoose";

async function check() {
  await mongoose.connect(process.env.MONGODB_URI!);
  
  // Check latest chat session with skills
  const sessions = await mongoose.connection.db!.collection("chat_sessions")
    .find({ skills: { $exists: true, $ne: [] } })
    .sort({ updated_at: -1 })
    .limit(1)
    .toArray();
  
  if (sessions.length === 0) {
    console.log("NO chat session with skills found!");
    await mongoose.disconnect();
    process.exit(1);
  }
  
  const chat = sessions[0];
  console.log("Latest session skills:", chat.skills);
  console.log("User email:", chat.user_email);
  
  // Build the same query the API builds
  const SKILL_STOP_WORDS = new Set(["and", "the", "for", "with", "data", "store", "technical", "through"]);
  
  function escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  
  function getSkillSearchTerms(skill: string): string[] {
    const terms = new Set<string>();
    const cleaned = skill.toLowerCase().trim();
    if (!cleaned) return [];
    terms.add(cleaned);
    cleaned.split(/[\s\-/,]+/).forEach((word) => {
      if (word.length >= 3 && !SKILL_STOP_WORDS.has(word)) {
        terms.add(word);
      }
    });
    return [...terms];
  }
  
  const conditions: Record<string, unknown>[] = [];
  for (const skill of chat.skills) {
    const escapedSkill = escapeRegex(skill);
    conditions.push(
      { title: { $regex: escapedSkill, $options: "i" } },
      { summary: { $regex: escapedSkill, $options: "i" } },
      { company: { $regex: escapedSkill, $options: "i" } }
    );
    for (const term of getSkillSearchTerms(skill)) {
      const escapedTerm = escapeRegex(term);
      conditions.push(
        { title: { $regex: escapedTerm, $options: "i" } },
        { summary: { $regex: escapedTerm, $options: "i" } },
        { company: { $regex: escapedTerm, $options: "i" } },
        { skills: { $regex: escapedTerm, $options: "i" } }
      );
    }
  }
  
  const skillQuery = conditions.length > 0 ? { $or: conditions } : null;
  console.log("\nSkill query conditions:", conditions.length);
  
  if (skillQuery) {
    const matched = await mongoose.connection.db!.collection("tech_blogs_feed")
      .find(skillQuery)
      .sort({ published_at: -1 })
      .limit(50)
      .toArray();
    
    console.log("Matched feeds:", matched.length);
    matched.slice(0, 10).forEach((f, i) => {
      console.log(`  ${i+1}. [${f.source_type}] ${f.company}: ${f.title?.substring(0, 70)}`);
    });
  }
  
  // Also check total feeds
  const total = await mongoose.connection.db!.collection("tech_blogs_feed").countDocuments();
  console.log("\nTotal feeds in DB:", total);
  
  // Check source_type distribution
  const sourceTypes = await mongoose.connection.db!.collection("tech_blogs_feed").aggregate([
    { $group: { _id: "$source_type", count: { $sum: 1 } } }
  ]).toArray();
  console.log("Source types:", sourceTypes);
  
  await mongoose.disconnect();
  process.exit(0);
}

check().catch(e => { console.error(e); process.exit(1); });
