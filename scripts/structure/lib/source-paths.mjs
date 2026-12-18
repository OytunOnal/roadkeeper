// @level domain
// Roadkeeper — the source-path helpers: which files are read as code. Matching paths is path-match.mjs's.

// a script's endings: JavaScript and TypeScript, as dependency-cruiser and the compiler parse them, and Astro
const SCRIPT_ENDINGS = "[cm]?[jt]s|[jt]sx|astro";
// the files the script parser takes
const SCRIPT = new RegExp(`\\.(?:${SCRIPT_ENDINGS})$`);
// the files read as code: the scripts, Python and C#
export const SOURCE = new RegExp(`\\.(?:${SCRIPT_ENDINGS}|py|cs)$`);
export const isCodeEdge =(e) => SOURCE.test(e.from) && SOURCE.test(e.to); // the only edges the check rules and the tab draws
export const isScript = (file) => SCRIPT.test(file);
export const isAstro = (file) => file.endsWith(".astro");
export const isPython = (file) => file.endsWith(".py");
export const isCsharp = (file) => file.endsWith(".cs");
export const isCsharpProject = (file) => file.endsWith(".csproj"); // a project file, read for what its `.cs` files see
// MSBuild's file of properties for every project at or below its folder, read as a project file is
export const isBuildProps = (file) => file === "Directory.Build.props" || file.endsWith("/Directory.Build.props");
// the files read for what C# files see beyond their own text: the project files and the folders' build properties
export const isCsharpBuildFile = (file) => isCsharpProject(file) || isBuildProps(file);
