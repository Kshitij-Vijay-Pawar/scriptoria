"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, MapPin, Package, Plus, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PropItem } from "@/lib/db/schema";
import type { LocationWithScenes } from "@/lib/story-bible/location.service";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Input,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@/components/ui";

export function LocationsWorkspace({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [locOpen, setLocOpen] = React.useState(false);
  const [propOpen, setPropOpen] = React.useState(false);

  const [locName, setLocName] = React.useState("");
  const [intExt, setIntExt] = React.useState<"INT" | "EXT" | "INT/EXT">("INT");
  const [atmosphere, setAtmosphere] = React.useState("");

  const [propName, setPropName] = React.useState("");
  const [propSig, setPropSig] = React.useState("");

  const { data: locations, isLoading: locLoading } = useQuery({
    queryKey: ["locations", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/locations`);
      if (!res.ok) throw new Error("Failed to load locations");
      const body = (await res.json()) as { locations: LocationWithScenes[] };
      return body.locations;
    },
  });

  const { data: propsList, isLoading: propLoading } = useQuery({
    queryKey: ["props", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/props`);
      if (!res.ok) throw new Error("Failed to load props");
      const body = (await res.json()) as { props: PropItem[] };
      return body.props;
    },
  });

  const createLoc = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/locations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: locName,
          interiorExterior: intExt,
          atmosphereNotes: atmosphere,
        }),
      });
      if (!res.ok) throw new Error("Failed to create location");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["locations", projectId] });
      setLocName("");
      setAtmosphere("");
      setLocOpen(false);
    },
  });

  const deleteLoc = useMutation({
    mutationFn: async (id: string) => {
      await fetch(`/api/projects/${projectId}/locations/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["locations", projectId] });
    },
  });

  const createProp = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/props`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: propName, significance: propSig }),
      });
      if (!res.ok) throw new Error("Failed to create prop");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["props", projectId] });
      setPropName("");
      setPropSig("");
      setPropOpen(false);
    },
  });

  const deleteProp = useMutation({
    mutationFn: async (id: string) => {
      await fetch(`/api/projects/${projectId}/props/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["props", projectId] });
    },
  });

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="font-serif text-3xl text-ink-primary">
        Locations &amp; Props
      </h1>
      <p className="mt-1 text-sm text-ink-secondary">
        Locations match automatically when referenced in Scene Headings.
      </p>

      <Tabs defaultValue="locations" className="mt-6">
        <div className="flex items-center justify-between gap-4">
          <TabsList>
            <TabsTrigger value="locations">Locations</TabsTrigger>
            <TabsTrigger value="props">Props</TabsTrigger>
          </TabsList>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setPropOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add Prop
            </Button>
            <Button size="sm" onClick={() => setLocOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add Location
            </Button>
          </div>
        </div>

        <TabsContent value="locations">
          {locLoading ? (
            <Skeleton className="h-36 w-full" />
          ) : !locations || locations.length === 0 ? (
            <EmptyState
              icon={<MapPin className="h-5 w-5" />}
              title="No locations yet"
              description="Add key sets and locations to link them to your scenes."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {locations.map((loc) => (
                <div
                  key={loc.id}
                  className="flex flex-col justify-between rounded-lg border border-border-subtle bg-elevated p-5"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <Badge variant="ink">{loc.interiorExterior}</Badge>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteLoc.mutate(loc.id)}
                        aria-label="Delete location"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <h3 className="mt-2 font-serif text-xl text-ink-primary">
                      {loc.name}
                    </h3>
                    {loc.atmosphereNotes ? (
                      <p className="mt-1.5 text-xs text-ink-secondary">
                        {loc.atmosphereNotes}
                      </p>
                    ) : null}
                  </div>
                  {loc.linkedScenes.length > 0 ? (
                    <div className="mt-4 space-y-1 border-t border-border-subtle pt-3">
                      {loc.linkedScenes.map((s) => (
                        <Link
                          key={s.id}
                          href={`/studio/${projectId}/write?sceneId=${s.id}`}
                          className="flex items-center justify-between text-xs text-accent-ink hover:underline"
                        >
                          <span className="truncate">{s.heading}</span>
                          <ArrowUpRight className="h-3 w-3 shrink-0" />
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="props">
          {propLoading ? (
            <Skeleton className="h-36 w-full" />
          ) : !propsList || propsList.length === 0 ? (
            <EmptyState
              icon={<Package className="h-5 w-5" />}
              title="No props yet"
              description="Track key story objects and their narrative significance."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {propsList.map((prop) => (
                <div
                  key={prop.id}
                  className="rounded-lg border border-border-subtle bg-elevated p-5"
                >
                  <div className="flex items-start justify-between">
                    <h3 className="font-serif text-xl text-ink-primary">
                      {prop.name}
                    </h3>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteProp.mutate(prop.id)}
                      aria-label="Delete prop"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {prop.significance ? (
                    <p className="mt-1.5 text-xs text-ink-secondary">
                      {prop.significance}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={locOpen} onOpenChange={setLocOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Location</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createLoc.mutate();
            }}
            className="mt-4 space-y-3.5"
          >
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="mb-1 block text-xs text-ink-secondary">Name</label>
                <Input required value={locName} onChange={(e) => setLocName(e.target.value)} placeholder="ROXY THEATER" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-ink-secondary">INT / EXT</label>
                <select
                  value={intExt}
                  onChange={(e) => setIntExt(e.target.value as typeof intExt)}
                  className="flex h-9 w-full rounded-md border border-border-strong bg-elevated px-2 text-sm"
                >
                  <option value="INT">INT</option>
                  <option value="EXT">EXT</option>
                  <option value="INT/EXT">INT/EXT</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">Atmosphere Notes</label>
              <Textarea rows={3} value={atmosphere} onChange={(e) => setAtmosphere(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setLocOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createLoc.isPending}>Create</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={propOpen} onOpenChange={setPropOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Prop</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createProp.mutate();
            }}
            className="mt-4 space-y-3.5"
          >
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">Prop Name</label>
              <Input required value={propName} onChange={(e) => setPropName(e.target.value)} placeholder="35mm Film Reel" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">Story Significance</label>
              <Textarea rows={3} value={propSig} onChange={(e) => setPropSig(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setPropOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createProp.isPending}>Create</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
