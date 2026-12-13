import { Outlet, useLoaderData, redirect } from "react-router";

export interface UserSessionData {
  email: string;
  gravatar: string;
  uid: number;
}

export async function shopLayoutLoader() {
  const res = await fetch("/api/whoami");

  if (res.status === 401 || res.status === 403 || !res.ok) {
    throw redirect("/login");
  }

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw redirect("/login");
  }

  const userSessionData = (await res.json()) as UserSessionData;
  return { userSessionData };
}

export type ShopLayoutLoaderData = Awaited<ReturnType<typeof shopLayoutLoader>>;

export default function ShopLayout() {
  const { userSessionData } = useLoaderData() as ShopLayoutLoaderData;

  return <Outlet context={{ userSessionData }} />;
}
