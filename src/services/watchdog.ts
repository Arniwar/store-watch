import prisma from "@/lib/prisma";
import { monitor } from "./monitor";
import { lookup } from "./store";
import { sendNotification } from "./notifications";

export const { run: runWatchdog, refresh } = monitor(prisma, lookup, sendNotification);
