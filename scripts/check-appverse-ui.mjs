// Render the actual Generate, Edit and Batch components with synthetic inputs.
// No browser account, token or image endpoint needed.
import {build} from "esbuild";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {rm} from "node:fs/promises";
const output = ".appverse-ui-test.mjs";
try {
  await build({
    stdin:{contents:`
      import React from "react";
      import {renderToStaticMarkup} from "react-dom/server";
      import {GenerationPanel} from "./src/components/GenerationPanel";
      import {BatchGenerationPanel} from "./src/components/BatchGenerationPanel";
      import "./src/i18n";
      const model = "tokenplan/appverse-image-uncensored";
      const base = {size:"2048x1024", advancedJson:"", inputImages:[]};
      const common={error:"", onChange:()=>{}, onSubmit:()=>{}};
      const render = (component,props) => renderToStaticMarkup(React.createElement(component, props));
      const generate = (selectedModel,images=[])=>render(GenerationPanel,{
        ...common, model:selectedModel, form:{...base, prompt:"A cat", count:1, maskImage:null, inputImages:images}
      });
      export const markup = {
        generate:generate(model),
        edit:generate(model,[{id:"mock", file:new File(["fixture"],"test.png",{type:"image/png"}),width:2048,height:1024,previewUrl:"blob:mock"}]),
        batch:render(BatchGenerationPanel,{...common,model,form:{...base,promptsText:"A cat",countPerPrompt:1},tasks:[],currentBatchId:null}),
        other:generate("flux-dev"),
      };
    `,resolveDir:process.cwd(),loader:"tsx"},
    bundle:true, platform:"node", format:"esm", packages:"external", outfile:output,
    jsx:"automatic",
  });
  const {markup}=await import(pathToFileURL(process.cwd()+"/"+output));
  const expected=["auto","256x256","512x512","1024x1024","1536x1024","1024x1536","1792x1024","1024x1792"];
  for (const mode of ["generate","edit","batch"]) {
    const html=markup[mode];
    const select=html.match(/<select[^>]*aria-label="Size \(width x height\)"[^>]*>[\s\S]*?<\/select>/)?.[0];
    assert.ok(select,mode+" size dropdown should render");
    assert.deepEqual([...select.matchAll(/<option value="([^"]+)"/g)].map(x=>x[1]),expected);
    assert.ok(/value="1792x1024" selected=""/.test(select));
    assert.ok(!html.includes('type="range"'));
    console.log("PASS "+mode+" UI exact enum and legacy selection");
  }
  assert.ok(markup.other.includes('type="range"'));
  console.log("PASS other model retains dimension sliders");
} finally {
  await rm(output,{force:true});
}
