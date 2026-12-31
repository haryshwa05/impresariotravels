import Shell from './Shell';
import './travel.css';
import './site.css';

// One page serves as the shell for every public URL. The server fills #site with the finished
// HTML for the requested address and puts its title and share tags in <head>. See server/render.jsx.
export default function Page() {
  return (
    <>
      <div id="site">
        <Shell />
      </div>
      <div id="site-end" hidden />
    </>
  );
}
