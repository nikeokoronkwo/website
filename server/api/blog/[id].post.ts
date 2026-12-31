export default defineEventHandler(async (event) => {
  // mock read body
  return {
    hello: "world",
  };
});
