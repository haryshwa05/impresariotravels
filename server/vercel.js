import { attachDatabasePool, waitUntil } from '@vercel/functions';
import { connect, serve } from './node.js';

const env = connect(process.env, attachDatabasePool);
export default (req, res) => serve(env, req, res, { waitUntil });
