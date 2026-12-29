import { beforeEach, describe, expect, mock, test } from "bun:test";

let userId = "me";
let contacts = [];
let writeError = null;
const queries = [];
const post = { id: "post", author_id: "author", school_name: "Campus", body: "Discussion", visibility: "public", tag: "chatter", created_at: "2026-12-29T00:00:00Z", like_count: 7 };
mock.module("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getUser: async () => ({ data: { user: userId ? { id: userId } : null } }) },
  from(table) {
    const query = { table, filters: [], operation: "select" };
    queries.push(query);
    const chain = {
      select() { return chain; },
      eq(key, value) { query.filters.push([key, value]); return chain; },
      in() { return chain; }, order() { return chain; }, limit() { return chain; },
      insert() { query.operation = "insert"; return chain; },
      delete() { query.operation = "delete"; return chain; },
      then(resolve, reject) {
        let data = [];
        if (table === "campus_posts") data = [post];
        if (table === "campus_post_likes" && userId) data = [{ post_id: "post", user_id: "me" }];
        if (table === "student_org_directory") data = [{ id: "org", name: "Organization", follower_count: 12 }];
        if (table === "student_orgs") data = contacts;
        return Promise.resolve({ data, error: query.operation === "select" ? null : writeError }).then(resolve, reject);
      },
    };
    return chain;
  },
} }));
mock.module("@/lib/screen", () => ({ screenBeforePublish: async () => {} }));
const { refreshCommunityPosts, listCommunityPosts, toggleLikeCommunityPost } = await import("../lib/community-storage.ts");
const { fetchOrgs } = await import("../lib/campus-db.ts");

beforeEach(() => { userId = "me"; contacts = []; writeError = null; queries.length = 0; });
describe("social privacy", () => {
  test("public total is preserved while only my like is requested", async () => {
    await refreshCommunityPosts();
    expect(listCommunityPosts()[0].likes).toBe(7);
    expect(listCommunityPosts()[0].likedByMe).toBe(true);
    expect(queries.find(q => q.table === "campus_post_likes").filters).toContainEqual(["user_id", "me"]);
  });
  test("guests see the aggregate but never request individual likes", async () => {
    userId = null;
    await refreshCommunityPosts();
    expect(listCommunityPosts()[0].likes).toBe(7);
    expect(listCommunityPosts()[0].likedByMe).toBe(false);
    expect(queries.some(q => q.table === "campus_post_likes")).toBe(false);
  });
  test("organizations keep their counts without an unauthorized contact", async () => {
    expect(await fetchOrgs()).toEqual([{ id: "org", name: "Organization", follower_count: 12, contact_email: null }]);
    expect(queries[0].table).toBe("student_org_directory");
  });
  test("contacts returned by owner/admin access remain available", async () => {
    contacts = [{ id: "org", contact_email: "owner@example.test" }];
    expect((await fetchOrgs())[0].contact_email).toBe("owner@example.test");
  });
  test("failed likes do not silently report success", async () => {
    await refreshCommunityPosts();
    writeError = new Error("Write denied");
    await expect(toggleLikeCommunityPost("post")).rejects.toThrow("Write denied");
  });
});