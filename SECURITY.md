# Security policy

Haiku Pad saves your haiku to your own Solid Pod, so a weakness in it could expose what you've written or let someone
else change it. Reports are welcome, and taken seriously.

## Reporting a vulnerability

Please don't open a public issue. Report it privately instead, through GitHub: on the repository's **Security** tab,
choose **Report a vulnerability**. Only the maintainer sees it.

It helps to say:

- which version it affects, or whether it's the live site at `haiku-pad.viboko.dev`
- how to reproduce it
- what someone could do with it

## What happens next

Haiku Pad has one maintainer, so a reply can take a few days. You'll hear back to say the report has arrived, then
again once it's understood. When there's a fix, it's deployed first and made public after, and you're credited if you
want to be.

## Supported versions

Haiku Pad is below 1.0. Only the version live at `haiku-pad.viboko.dev` gets security fixes.

## Not covered here

- A weakness in how Haiku Pad saves to a Pod is most likely in [Solid Accord](https://github.com/viboko/solid-accord),
  which has its own security policy. If you're not sure which, report it here.
- A weakness in a Solid server or identity provider belongs with that project. If it affects Haiku Pad, please tell us
  as well.
