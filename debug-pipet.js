const { exec } = require("child_process");
const fs = require("fs").promises;
const path = require("path");
const util = require("util");

const execAsync = util.promisify(exec);

async function scrapeGoogleMaps(niche, location) {
  const query = `${niche} in ${location}`;
  const encodedQuery = encodeURIComponent(query);
  const url = `https://www.google.com/maps/search/${encodedQuery}`;

  // Dumb scraper script - Move parsing to Node.js
  const script = `(async()=>{const r=[];const items=document.querySelectorAll('div[role="article"]');for(const i of items){const links=Array.from(i.querySelectorAll('a')).map(a=>a.href);const text=i.innerText;r.push({text,links})}return r})()`;

  const pipetContent = `playwright ${url}
${script}`;

  const fileName = `debug-search-${Date.now()}.pipet`;
  // Save in project root (parent of web-app)
  const filePath = path.join(process.cwd(), "..", fileName);

  await fs.writeFile(filePath, pipetContent);
  console.log("Created pipet file:", filePath);

  try {
    const binaryPath = path.join(process.cwd(), "..", "pipet-darwin-arm64");
    console.log("Running binary:", binaryPath);

    const { stdout, stderr } = await execAsync(`${binaryPath} --verbose --json ${filePath}`);

    console.log("Pipet Output:", stdout);
    if (stderr) console.error("Pipet Stderr:", stderr);

    // Clean up
    // await fs.unlink(filePath);

    const rawResults = JSON.parse(stdout);
    const items = rawResults[0][0];

    const parsed = items.map(item => {
      const lines = item.text.split('\n');
      const title = lines[0];

      // Improved Phone Regex to handle +1, dots, spaces
      const phoneRegex = /(?:\+?\d{1,2}\s?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/;
      const phone = lines.find(l => phoneRegex.test(l)) || "";

      const hasWebsite = item.text.includes("Website");

      const socialLinks = item.links.filter(h =>
        h.includes("facebook.com") ||
        h.includes("instagram.com") ||
        h.includes("linkedin.com")
      );

      return { title, hasWebsite, phone, socialLinks, raw: item.text };
    });

    console.log("Parsed Results:", JSON.stringify(parsed, null, 2));
    return parsed;
  } catch (error) {
    console.error("Pipet execution failed:", error);
    if (error.stderr) console.error("Pipet Stderr from error:", error.stderr);
    throw error;
  }
}

async function main() {
  try {
    console.log("Testing scrapeGoogleMaps...");
    const results = await scrapeGoogleMaps("Plumber", "New York");
    console.log("Success:", results);
  } catch (error) {
    console.error("Failed main execution");
  }
}

main();
