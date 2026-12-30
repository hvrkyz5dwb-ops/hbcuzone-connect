<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Schema changes use Lovable's migration tool and its generated Drizzle history; never hand-edit migration metadata.
- Social totals are maintained by database triggers, not client-writable counts; directory reads explicitly omit private contact fields.
- Social sign-in inside the Capacitor shell runs through the system browser sheet (`@capacitor/browser`) and the `/auth/native-return` bridge, never inside the web view: Google blocks embedded web views. Deep-link results are accepted only with the per-attempt nonce.
