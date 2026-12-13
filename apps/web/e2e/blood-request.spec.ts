import { expect, test } from "@playwright/test";
import { enableConnected } from "./helpers/processing";

test("requester and donor see contact only once the donor accepts", async ({ page }) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 360, height: 820 });
  const c = page.context();
  const id = "7dfdb9d4-90f0-4f88-8d11-541f1e5d96b0";
  const phone = "+919000000000";
  const donorPhone = "+919000000001";
  const date = new Date(Date.now() + 4 * 3_600_000).toISOString();
  const common = { id, bloodGroup: "O+", component: "red_cells", units: 2, hospital: "Demo Hospital",
    district: "ernakulam", neededBy: date, createdAt: new Date().toISOString(), expiresAt: date, status: "open" };
  const account = { id: "6d948f76-3ab7-4b6e-b4f6-51e1ef7c14c0", email: "demo@example.test",
    emailVerified: true, name: "Meera", role: "user", locale: "en-IN", timezone: "Asia/Kolkata", phone,
    channels: { telegram: false, push: false }, createdAt: "2026-12-11T08:00:00.000Z" };
  let accepted=false,closed=false,created=false;let mode="requester";
  const summary=(role: "requester" | "donor") =>({...common,myRole:role,myResponse:role==="donor"?(accepted?"accepted":"notified"):null,
    contact:role==="donor"&&accepted?{name:"Meera",phone}:null,notifiedCount:4,status:closed?"closed":"open"});
  await c.route("**/api/**",async r=>{
    const path=new URL(r.request().url()).pathname;
    const method=r.request().method();
    if(path==="/api/v1/me")return r.fulfill({json:account});
    if(path==="/api/v1/donor")return r.fulfill({json:{profile:{bloodGroup:"O+",district:"ernakulam",sexAtBirth:"female",lastDonationDate:null,available:true,channels:["push"],quietStart:null,quietEnd:null,optedInAt:account.createdAt,donationCount:0},nextEligibleDate:null,donations:[]}});
    if(path==="/api/v1/blood-requests"&&method==="GET")return r.fulfill({json:{requests:created?[summary("requester")]:[]}});
    if(path==="/api/v1/blood-requests"&&method==="POST"){const b=r.request().postDataJSON();if(b.neverPayAcknowledged!==true||"contactPhone" in b)throw Error("Unexpected create payload");created=true;return r.fulfill({status:201,json:summary("requester")});}
    if(path.endsWith("/respond")&&method==="POST"){accepted=r.request().postDataJSON().response==="accepted";return r.fulfill({json:summary("donor")});}
    if(path.endsWith("/close")){closed=true;return r.fulfill({json:{id,status:"closed"}});}
    if(path.endsWith(id))return r.fulfill({json:mode==="donor"?summary("donor"):{...common,myRole:"requester",status:closed?"closed":"open",counts:{notified:4,accepted:accepted?1:0,declined:1},acceptedDonors:accepted?[{firstName:"Arjun",phone:donorPhone}]:[]}});
    return r.fulfill({status:503,json:{}});
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await enableConnected(page);
  const p = page;
  await p.goto("/blood/request/",{waitUntil:"domcontentloaded",timeout:90000});
  await p.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const q = indexedDB.open("sva-auth", 1);
      q.onupgradeneeded = () => q.result.createObjectStore("session");
      q.onerror = () => reject(q.error);
      q.onsuccess = () => {
        const t = q.result.transaction("session", "readwrite");
        t.objectStore("session").put("synthetic-bearer", "bearer");
        t.oncomplete = () => { q.result.close(); resolve(); };
        t.onerror = () => reject(t.error);
      };
    });
  });
  await p.reload({ waitUntil: "domcontentloaded" });
  await expect(p.getByRole("heading",{name:"What is needed?"})).toBeVisible({timeout:35000});
  await expect(p.getByRole("button",{name:"Continue"})).toBeDisabled();
  await p.getByText("O+", { exact: true }).click();
  await p.getByLabel("Blood component").selectOption("red_cells");
  await p.getByRole("button",{name:"Continue"}).press("Enter");
  await expect(p.getByRole("heading",{name:"Where and when?"})).toBeFocused();
  await p.getByLabel("Hospital or blood centre").fill("Demo Hospital");
  await p.getByLabel("District").selectOption("ernakulam");
  const local=new Date(Date.now()+4*3600000);
  const minute=new Date(local.getTime()-local.getTimezoneOffset()*60000).toISOString().slice(0,16);
  await p.getByLabel("Needed by").fill(minute);
  await p.getByRole("button",{name:"Continue"}).click();
  await expect(p.getByRole("button",{name:"Send request"})).toBeDisabled();
  await p.getByRole("checkbox").check();
  await p.getByRole("button",{name:"Send request"}).click();
  await expect(p.getByRole("heading",{name:"Track request"})).toBeVisible();
  await expect(p.locator("a[href='tel:"+donorPhone+"']")).toHaveCount(0);
  if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error("360px overflow");
  mode="donor";
  await p.goto("/blood/respond/?id="+id,{waitUntil:"domcontentloaded"});
  await expect(p.getByRole("button",{name:"I can donate"})).toBeVisible({timeout:20000});
  await expect(p.locator("a[href='tel:"+phone+"']")).toHaveCount(0);
  await p.getByRole("button",{name:"I can donate"}).click();
  await expect(p.locator("a[href='tel:"+phone+"']")).toBeVisible();
  mode="requester";
  await p.goto("/blood/request/?id="+id,{waitUntil:"domcontentloaded"});
  await expect(p.locator("a[href='tel:"+donorPhone+"']")).toBeVisible();
  await p.setViewportSize({width:1280,height:900});
  await p.getByRole("button",{name:"Close request"}).click();
  await expect(p.getByRole("button",{name:"Cancel"})).toBeFocused();
  await p.getByRole("button",{name:"Cancel"}).click();
  await expect(p.getByRole("button",{name:"Close request"})).toBeFocused();
  await p.getByRole("button",{name:"Close request"}).click();
  await p.getByRole("group",{name:"Close this request and stop new matches?"}).getByRole("button",{name:"Close request"}).click();
  await expect(p.getByRole("status").getByText("Closed")).toBeVisible();
  for(const width of [360,720,1280]) {
    await p.setViewportSize({width,height:900});
    if(width===720)await p.evaluate(()=>document.body.style.zoom="2");
    if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error("layout overflow "+width);
    if(width===720)await p.evaluate(()=>document.body.style.zoom="");
  }
});
